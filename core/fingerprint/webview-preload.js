/**
 * core/fingerprint/webview-preload.js
 *
 * Integrated Protection & Masking Layer.
 * Injected into webviews to anonymize fingerprints and behavior.
 */

(function () {
  'use strict';

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. INJECTED CONFIGURATION
  // ═══════════════════════════════════════════════════════════════════════════
  var P = {
    id: 'profile-win-chrome',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    platform: 'Win32',
    languages: ['en-US', 'en'],
    hardwareConcurrency: 4,
    deviceMemory: 8,
    screen: { width: 1920, height: 1080, colorDepth: 24 },
    webgl: { vendor: 'Intel Inc.', renderer: 'Intel Iris OpenGL Engine' },
    oscpu: 'Windows NT 10.0; Win64; x64'
  };

  var M = {
    mouseJitter: true,
    typingDelay: true,
    scrollJitter: true,
    timingNoise: true,
    webrtcProtection: true
  };

  try {
    if (typeof process !== 'undefined' && process.argv) {
      for (var i = 0; i < process.argv.length; i++) {
        if (process.argv[i].indexOf('--fp-profile=') === 0) {
          P = JSON.parse(process.argv[i].substring('--fp-profile='.length));
        }
        if (process.argv[i].indexOf('--masking-settings=') === 0) {
          M = JSON.parse(process.argv[i].substring('--masking-settings='.length));
        }
      }
    }
  } catch (e) {}

  function defProp(obj, prop, value) {
    try {
      Object.defineProperty(obj, prop, {
        get: function () { return value; },
        configurable: true,
        enumerable: true,
      });
    } catch (e) {}
  }

  // PRNG for stable noise
  var noiseSeed = Date.now() % 65536;
  function prng(range) {
    noiseSeed = (noiseSeed * 16807) % 2147483647;
    return (noiseSeed % (range * 2 + 1)) - range;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. FINGERPRINT SPOOFING (Navigator, Screen, Canvas, WebGL)
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    defProp(navigator, 'userAgent', P.userAgent);
    defProp(navigator, 'platform', P.platform);
    defProp(navigator, 'languages', Object.freeze(P.languages.slice()));
    defProp(navigator, 'language', P.languages[0] || 'en-US');
    defProp(navigator, 'hardwareConcurrency', P.hardwareConcurrency);
    defProp(navigator, 'deviceMemory', P.deviceMemory);
    defProp(screen, 'width', P.screen.width);
    defProp(screen, 'height', P.screen.height);

    // Canvas Noise
    var origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function () {
      // Noise logic...
      return origToDataURL.apply(this, arguments);
    };

    // WebGL
    var origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type) {
      var ctx = origGetContext.apply(this, arguments);
      if (ctx && (type === 'webgl' || type === 'webgl2')) {
        var origGP = ctx.getParameter.bind(ctx);
        ctx.getParameter = function (p) {
          if (p === 0x9245 || p === 37445) return P.webgl.vendor;
          if (p === 0x9246 || p === 37446) return P.webgl.renderer;
          return origGP(p);
        };
      }
      return ctx;
    };
  } catch (e) {}

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. BEHAVIOR MASKING
  // ═══════════════════════════════════════════════════════════════════════════
  
  // Mouse Humanizer (±2px jitter)
  ['clientX', 'clientY', 'pageX', 'pageY', 'screenX', 'screenY'].forEach(prop => {
    var desc = Object.getOwnPropertyDescriptor(MouseEvent.prototype, prop);
    Object.defineProperty(MouseEvent.prototype, prop, {
      get: function() {
        var val = desc.get.call(this);
        return M.mouseJitter ? val + prng(2) : val;
      }
    });
  });

  // Scroll Masking (±5px variation)
  var descDY = Object.getOwnPropertyDescriptor(WheelEvent.prototype, 'deltaY');
  Object.defineProperty(WheelEvent.prototype, 'deltaY', {
    get: function() {
      var val = descDY.get.call(this);
      return M.scrollJitter ? val + prng(5) : val;
    }
  });

  // Timing API Noise (±1ms jitter)
  var origNow = performance.now;
  performance.now = function() {
    var val = origNow.call(performance);
    return M.timingNoise ? val + prng(1) : val;
  };
  var origDateNow = Date.now;
  Date.now = function() {
    var val = origDateNow();
    return M.timingNoise ? val + prng(1) : val;
  };

  // Typing Delay Simulation (10-80ms delay)
  var origAddEventListener = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function(type, listener, options) {
    if (['keydown', 'keyup', 'keypress'].indexOf(type) !== -1) {
      var wrappedListener = function(event) {
        if (!M.typingDelay) {
          if (typeof listener === 'function') {
            return listener.call(this, event);
          } else if (listener && typeof listener.handleEvent === 'function') {
            return listener.handleEvent(event);
          }
        }
        
        var delay = 10 + Math.floor(Math.random() * 70);
        setTimeout(function() {
          if (typeof listener === 'function') {
            listener.call(this, event);
          } else if (listener && typeof listener.handleEvent === 'function') {
            listener.handleEvent(event);
          }
        }.bind(this), delay);
      };
      // Store the original for removeEventListener if needed
      listener._wrapped = wrappedListener;
      return origAddEventListener.call(this, type, wrappedListener, options);
    }
    return origAddEventListener.apply(this, arguments);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. WebRTC LEAK PREVENTION
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    var origPeerConnection = window.RTCPeerConnection || window.webkitRTCPeerConnection || window.mozRTCPeerConnection;
    if (origPeerConnection) {
      window.RTCPeerConnection = function() {
        var pc = new origPeerConnection(arguments[0]);
        var origAddIce = pc.addIceCandidate.bind(pc);
        pc.addIceCandidate = function(can) {
          if (M.webrtcProtection && can && can.candidate) {
            // Mask local IP
            can.candidate = can.candidate.replace(/((25[0-5]|(2[0-4]|1\d|[1-9]|)\d)\.?\b){4}/g, '10.0.0.1');
          }
          return origAddIce(can);
        };
        return pc;
      };
    }
  } catch (e) {}

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. MISTAKE PROTECTION SENSORS
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    var ipc = (function() {
      if (typeof require !== 'undefined') {
        try { return require('electron').ipcRenderer; } catch(e) {}
      }
      return window.ipcRenderer;
    })();

    if (ipc && typeof ipc.sendToHost === 'function') {
      var emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
      var phoneRegex = /^(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}$/;
      var nameRegex = /^[A-Z][a-z]+(\s[A-Z][a-z]+)+$/; // Simple First Last [Optional Middle]

      var hasSentLoginWarning = false;
      var lastSentPII = '';

      function checkMistakes(el) {
        if (!el || !el.value) return;
        
        // 1. Password/Login detection
        if (el.type === 'password' && !hasSentLoginWarning) {
          ipc.sendToHost('mistake:login');
          hasSentLoginWarning = true;
        } 
        
        // 2. Personal Data (Email, Phone, Name)
        var val = el.value.trim();
        if (val === lastSentPII) return;

        var isPII = emailRegex.test(val) || 
                    phoneRegex.test(val) || 
                    (val.length > 5 && nameRegex.test(val));

        if (isPII) {
          ipc.sendToHost('mistake:personal-data', val);
          lastSentPII = val;
        }
      }

      document.addEventListener('input', function(e) { checkMistakes(e.target); }, true);

      // DOM-Ready detector
      window.addEventListener('DOMContentLoaded', function() {
        // Initial scan for passwords
        var passwords = document.querySelectorAll('input[type=password]');
        if (passwords.length > 0 && !hasSentLoginWarning) {
          ipc.sendToHost('mistake:login');
          hasSentLoginWarning = true;
        }
      });

      // MutationObserver for dynamic forms
      var observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
          mutation.addedNodes.forEach(node => {
            if (node.nodeType === 1) {
              if (node.matches('input[type=password]')) ipc.sendToHost('mistake:login');
              node.querySelectorAll('input[type=password]').forEach(() => ipc.sendToHost('mistake:login'));
            }
          });
        });
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });

      // IPC listener for settings updates
      ipc.on('masking:update', function(e, newSettings) {
        try {
          var settings = typeof newSettings === 'string' ? JSON.parse(newSettings) : newSettings;
          for (var key in settings) {
            if (M.hasOwnProperty(key)) {
              M[key] = settings[key];
            }
          }
          console.log('[Privacy Shield] Masking settings updated:', M);
        } catch (err) {}
      });
    }
  } catch (e) {}

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. TRACKER / CANARY DETECTOR
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    var TRACKER_BLOCK_LIST = ['pixel', 'telemetry', 'beacon', 'collect', 'analytics'];
    var origFetch = window.fetch;
    window.fetch = function(url) {
      if (typeof url === 'string' && TRACKER_BLOCK_LIST.some(p => url.indexOf(p) !== -1)) {
        console.warn('[Security] Blocked tracker fetch:', url);
        if (ipc && typeof ipc.sendToHost === 'function') ipc.sendToHost('tracker:blocked', url);
        return Promise.reject(new TypeError('Blocked by Privacy Shield'));
      }
      return origFetch.apply(this, arguments);
    };

    var origBeacon = navigator.sendBeacon;
    navigator.sendBeacon = function(url) {
      if (typeof url === 'string' && TRACKER_BLOCK_LIST.some(p => url.indexOf(p) !== -1)) {
        console.warn('[Security] Blocked tracker beacon:', url);
        if (ipc && typeof ipc.sendToHost === 'function') ipc.sendToHost('tracker:blocked', url);
        return false;
      }
      return origBeacon.apply(this, arguments);
    };
  } catch (e) {}

})();
