/**
 * core/fingerprint/fingerprint-engine.ts
 *
 * Manages fingerprint profiles and generates the JavaScript injection
 * script that overrides browser APIs in the webview content world.
 *
 * This module is framework-agnostic (no React / Zustand). It can be
 * used from the main process, a utility process, or imported into the
 * renderer via the @core alias.
 */

import profiles from './profiles.json';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ScreenProfile {
  width: number;
  height: number;
  colorDepth: number;
}

export interface WebGLProfile {
  vendor: string;
  renderer: string;
}

export interface FingerprintProfile {
  id: string;
  name: string;
  userAgent: string;
  platform: string;
  languages: string[];
  hardwareConcurrency: number;
  deviceMemory: number;
  screen: ScreenProfile;
  webgl: WebGLProfile;
  timezone: string;
  oscpu: string;
}

// ─── Profile Management ───────────────────────────────────────────────────────

/** All available profiles loaded from profiles.json. */
export const ALL_PROFILES: FingerprintProfile[] = profiles as FingerprintProfile[];

/** Get a profile by ID. Returns the first profile if ID is not found. */
export function getProfile(id: string): FingerprintProfile {
  return ALL_PROFILES.find((p) => p.id === id) ?? ALL_PROFILES[0];
}

/** Get a random profile. */
export function getRandomProfile(): FingerprintProfile {
  const index = Math.floor(Math.random() * ALL_PROFILES.length);
  return ALL_PROFILES[index];
}

/** Default profile (Windows + Chrome — the most common combination). */
export const DEFAULT_PROFILE = ALL_PROFILES[0];

// ─── Injection Script Generator ───────────────────────────────────────────────

/**
 * Generate a self-executing JavaScript string that, when run in a web
 * page's main world, overrides all fingerprint-leaking APIs.
 *
 * The generated script:
 * 1. Overrides navigator properties (userAgent, platform, languages, etc.)
 * 2. Overrides screen dimensions and colorDepth
 * 3. Adds noise to Canvas toDataURL / getImageData
 * 4. Spoofs WebGL vendor & renderer
 * 5. Blocks Battery API
 * 6. Blocks Sensor APIs (DeviceMotion, DeviceOrientation)
 */
export function generateInjectionScript(profile: FingerprintProfile): string {
  // We use a template literal. All values are JSON-stringified to prevent
  // injection issues (profile data is trusted/internal, but defense-in-depth).
  return `(function() {
  'use strict';

  // ═══════════════════════════════════════════════════════════════════════════
  // FINGERPRINT PROFILE
  // ═══════════════════════════════════════════════════════════════════════════
  var P = ${JSON.stringify(profile)};

  // Helper: define a non-configurable getter on an object.
  function defProp(obj, prop, value) {
    try {
      Object.defineProperty(obj, prop, {
        get: function() { return value; },
        configurable: true,
        enumerable: true
      });
    } catch(e) {}
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. NAVIGATOR OVERRIDES
  // ═══════════════════════════════════════════════════════════════════════════
  (function() {
    defProp(navigator, 'userAgent', P.userAgent);
    defProp(navigator, 'platform', P.platform);
    defProp(navigator, 'languages', Object.freeze(P.languages.slice()));
    defProp(navigator, 'language', P.languages[0] || 'en-US');
    defProp(navigator, 'hardwareConcurrency', P.hardwareConcurrency);
    defProp(navigator, 'deviceMemory', P.deviceMemory);
    defProp(navigator, 'appVersion', P.userAgent.replace(/^Mozilla\\//, ''));
    defProp(navigator, 'vendor', 'Google Inc.');
    defProp(navigator, 'maxTouchPoints', 0);

    // Oscpu (Firefox-specific but harmless on Chrome)
    try {
      defProp(navigator, 'oscpu', P.oscpu);
    } catch(e) {}
  })();

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. SCREEN OVERRIDES (with random padding)
  // ═══════════════════════════════════════════════════════════════════════════
  (function() {
    var padW = Math.floor(Math.random() * 5); // 0-4px padding
    var padH = Math.floor(Math.random() * 5);
    
    var screenProps = {
      width:       P.screen.width + padW,
      height:      P.screen.height + padH,
      availWidth:  P.screen.width + padW,
      availHeight: P.screen.height + padH - 40,
      colorDepth:  P.screen.colorDepth,
      pixelDepth:  P.screen.colorDepth
    };
    for (var key in screenProps) {
      defProp(screen, key, screenProps[key]);
    }

    defProp(window, 'outerWidth', P.screen.width + padW);
    defProp(window, 'outerHeight', P.screen.height + padH);
    defProp(window, 'innerWidth', P.screen.width + padW);
    defProp(window, 'innerHeight', P.screen.height + padH);
    defProp(window, 'devicePixelRatio', 1);
  })();

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. CANVAS & AUDIO FINGERPRINT NOISE
  // ═══════════════════════════════════════════════════════════════════════════
  (function() {
    var seed = Date.now() % 65536;
    function prng() {
      seed = (seed * 16807 + 0) % 2147483647;
      return (seed & 0xff) / 128 - 1; 
    }

    // ─── toDataURL noise ──────────────────────────────────────────────────
    var origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function() {
      try {
        var ctx = this.getContext('2d');
        if (ctx) {
          var imgData = ctx.getImageData(0, 0, this.width, this.height);
          var data = imgData.data;
          var step = Math.max(1, Math.floor(data.length / 400));
          for (var i = 0; i < data.length; i += step * 4) {
            data[i]     = Math.max(0, Math.min(255, data[i]     + Math.round(prng() * 2)));
            data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + Math.round(prng() * 2)));
            data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + Math.round(prng() * 2)));
          }
          ctx.putImageData(imgData, 0, 0);
        }
      } catch(e) {}
      return origToDataURL.apply(this, arguments);
    };

    // ─── AudioContext noise ───────────────────────────────────────────────
    var origGetChannelData = AudioBuffer.prototype.getChannelData;
    AudioBuffer.prototype.getChannelData = function() {
      var data = origGetChannelData.apply(this, arguments);
      try {
        for (var i = 0; i < data.length; i += 100) {
          data[i] = data[i] + (prng() * 0.0000001);
        }
      } catch(e) {}
      return data;
    };
  })();

  // ═══════════════════════════════════════════════════════════════════════════
  // 3.5 GEOLOCATION SPOOFING (Geo-Inaccurate)
  // ═══════════════════════════════════════════════════════════════════════════
  (function() {
    // These defaults can be overridden by additionalArguments if needed
    var fakeGeo = {
      lat: 35.6762 + (prng() * 0.01), // Tokyo Default or randomized around it
      lng: 139.6503 + (prng() * 0.01)
    };

    var geo = {
      getCurrentPosition: function(success, error, opts) {
        setTimeout(function() {
          success({
            coords: {
              latitude: fakeGeo.lat,
              longitude: fakeGeo.lng,
              accuracy: 20,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null
            },
            timestamp: Date.now()
          });
        }, 100);
      },
      watchPosition: function(success, error, opts) {
        this.getCurrentPosition(success, error, opts);
        return Math.floor(Math.random() * 1000);
      },
      clearWatch: function() {}
    };

    defProp(navigator, 'geolocation', geo);
  })();

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. WEBGL VENDOR & RENDERER
  // ═══════════════════════════════════════════════════════════════════════════
  (function() {
    var WEBGL_CONTEXTS = ['webgl', 'experimental-webgl', 'webgl2'];

    var origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type) {
      var ctx = origGetContext.apply(this, arguments);
      if (ctx && WEBGL_CONTEXTS.indexOf(type) !== -1) {
        patchWebGL(ctx);
      }
      return ctx;
    };

    function patchWebGL(gl) {
      if (gl.__fp_patched) return;
      gl.__fp_patched = true;

      var origGetParameter = gl.getParameter.bind(gl);
      gl.getParameter = function(param) {
        // UNMASKED_VENDOR_WEBGL = 0x9245
        if (param === 0x9245 || param === 37445) return P.webgl.vendor;
        // UNMASKED_RENDERER_WEBGL = 0x9246
        if (param === 0x9246 || param === 37446) return P.webgl.renderer;
        return origGetParameter(param);
      };

      // Also patch getExtension for WEBGL_debug_renderer_info
      var origGetExtension = gl.getExtension.bind(gl);
      gl.getExtension = function(name) {
        if (name === 'WEBGL_debug_renderer_info') {
          return {
            UNMASKED_VENDOR_WEBGL: 0x9245,
            UNMASKED_RENDERER_WEBGL: 0x9246
          };
        }
        return origGetExtension(name);
      };
    }
  })();

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. BLOCK BATTERY API
  // ═══════════════════════════════════════════════════════════════════════════
  (function() {
    if (navigator.getBattery) {
      navigator.getBattery = function() {
        return Promise.reject(new DOMException('Battery API blocked', 'NotAllowedError'));
      };
    }
    // Also delete the property entirely for extra safety
    try {
      Object.defineProperty(navigator, 'getBattery', {
        value: function() {
          return Promise.reject(new DOMException('Battery API blocked', 'NotAllowedError'));
        },
        configurable: false,
        writable: false
      });
    } catch(e) {}
  })();

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. BLOCK SENSOR APIs
  // ═══════════════════════════════════════════════════════════════════════════
  (function() {
    // DeviceMotionEvent
    if (typeof window.DeviceMotionEvent !== 'undefined') {
      window.DeviceMotionEvent = null;
      window.ondevicemotion = null;
    }

    // DeviceOrientationEvent
    if (typeof window.DeviceOrientationEvent !== 'undefined') {
      window.DeviceOrientationEvent = null;
      window.ondeviceorientation = null;
    }

    // Block addEventListener for these event types
    var origAddEventListener = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function(type) {
      if (type === 'devicemotion' || type === 'deviceorientation') {
        return; // silently block
      }
      return origAddEventListener.apply(this, arguments);
    };
  })();

  // Tag: fingerprint spoofing active
  window.__FP_SPOOFED__ = true;
  window.__FP_PROFILE_ID__ = P.id;
})();`;
}

/**
 * Generate the injection script using the default profile.
 * Convenience function for quick use.
 */
export function generateDefaultInjectionScript(): string {
  return generateInjectionScript(DEFAULT_PROFILE);
}
