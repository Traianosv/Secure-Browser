import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { usePrivacyStore } from '../stores/privacyStore';

const Settings: React.FC = () => {
  const { 
    routing, 
    setRouting, 
    maskingSettings, 
    setMaskingSetting,
    initFromBackend,
    resetToDefaults
  } = usePrivacyStore();

  useEffect(() => {
    initFromBackend();
  }, []);

  const privacyPresets = [
    { id: 'STANDARD', name: 'Standard', desc: 'Balanced privacy with high compatibility.', color: 'gray' },
    { id: 'HIGH', name: 'High Shield', desc: 'Strong protection. Recommended for daily browsing.', color: 'teal' },
    { id: 'MAXIMUM', name: 'Lockdown', desc: 'Maximum paranoia. Some sites may break.', color: 'purple' },
  ];

  return (
    <div className="min-h-screen bg-[#0D0F14] text-[#E8EAED] p-8 lg:p-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="max-w-4xl mx-auto">
        <header className="mb-12">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-teal-400 to-cyan-500 bg-clip-text text-transparent">
            Security Settings
          </h1>
          <p className="text-gray-500">Configure your browser's primary defense mechanisms.</p>
        </header>

        {/* Privacy Presets */}
        <section className="mb-16">
          <h2 className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-6">Privacy Presets</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {privacyPresets.map((preset) => (
              <button
                key={preset.id}
                className={`text-left p-6 rounded-3xl border transition-all duration-300 ${
                  false // Replace with current preset logic
                    ? 'bg-teal-500/10 border-teal-500/50 ring-1 ring-teal-500/20'
                    : 'bg-white/5 border-white/5 hover:border-white/10'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl bg-teal-500/10 flex items-center justify-center mb-4`}>
                    <svg className="w-5 h-5 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                </div>
                <h3 className="font-bold text-lg mb-1">{preset.name}</h3>
                <p className="text-xs text-gray-400 leading-relaxed">{preset.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Behavior Masking */}
        <section className="mb-16">
          <h2 className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-6">Behavior Masking</h2>
          <div className="space-y-3">
            {[
              { key: 'mouseJitter', name: 'Mouse Humanizer', desc: 'Adds ±2px random jitter to coordinates.' },
              { key: 'typingDelay', name: 'Natural Typing Simulation', desc: 'Introduces 10-80ms delays to keystrokes.' },
              { key: 'scrollJitter', name: 'Scroll Masking', desc: 'Variable scroll delta variation.' },
              { key: 'timingNoise', name: 'Timing API Jitter', desc: 'Spoof performance.now() and Date.now().' },
              { key: 'webrtcProtection', name: 'WebRTC Leak Prevention', desc: 'Forced local IP cloaking (10.0.0.1).' },
            ].map((item) => (
              <div 
                key={item.key}
                className="flex items-center justify-between p-6 bg-white/5 border border-white/5 rounded-3xl"
              >
                <div>
                  <h4 className="font-medium text-white">{item.name}</h4>
                  <p className="text-xs text-gray-500">{item.desc}</p>
                </div>
                <button
                  onClick={() => setMaskingSetting(item.key as any, !maskingSettings[item.key as keyof typeof maskingSettings])}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    maskingSettings[item.key as keyof typeof maskingSettings] ? 'bg-teal-500' : 'bg-gray-700'
                  }`}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${
                    maskingSettings[item.key as keyof typeof maskingSettings] ? 'left-7' : 'left-1'
                  }`} />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Advanced Routing */}
        <section className="mb-16">
          <h2 className="text-sm font-bold uppercase tracking-widest text-gray-500 mb-6">Routing Infrastructure</h2>
          <div className="p-8 bg-white/5 border border-white/5 rounded-[40px] space-y-8">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium text-white mb-1">Global Routing Mode</h4>
                <p className="text-xs text-gray-500">Current active tunnel for all identity tabs.</p>
              </div>
              <select 
                value={routing}
                onChange={(e) => setRouting(e.target.value as any)}
                className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-teal-400"
              >
                <option value="TOR">Tor Network</option>
                <option value="VPN">System VPN / Proxy</option>
                <option value="DIRECT">Direct Connection</option>
              </select>
            </div>
            
            <div className="h-[1px] bg-white/5 w-full" />

            <div className="flex items-center justify-between opacity-50">
                <div>
                    <h4 className="font-medium text-white mb-1">Auto-Route Rotation</h4>
                    <p className="text-xs text-gray-500">Automatically switch circuits every 30 minutes.</p>
                </div>
                <button className="relative w-12 h-6 bg-gray-700 rounded-full cursor-not-allowed">
                    <div className="absolute top-1 left-1 w-4 h-4 bg-white/20 rounded-full" />
                </button>
            </div>
          </div>
        </section>

        {/* Danger Zone */}
        <section className="mb-16">
          <h2 className="text-sm font-bold uppercase tracking-widest text-red-500/60 mb-6">Danger Zone</h2>
          <div className="p-8 bg-red-500/5 border border-red-500/10 rounded-[40px] space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium text-white mb-1">Clear All Session Data</h4>
                <p className="text-xs text-gray-500">Wipe all tabs, identity histories, and cookies immediately.</p>
              </div>
              <button 
                onClick={() => {
                   if(confirm('Are you sure? This will wipe ALL browsing data and RELAUNCH the app.')) {
                      window.electronAPI.send('app:emergency-clear');
                   }
                }}
                className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-6 py-2 rounded-xl text-xs font-bold transition-all"
              >
                Wipe All Data
              </button>
            </div>
            
            <div className="h-[1px] bg-red-500/10 w-full" />

            <div className="flex items-center justify-between">
                <div>
                    <h4 className="font-medium text-white mb-1">Reset to Defaults</h4>
                    <p className="text-xs text-gray-500">Reset all security settings and presets to AEGIS defaults.</p>
                </div>
                <button 
                   onClick={() => {
                      if(confirm('Reset all privacy settings to defaults?')) {
                        resetToDefaults();
                      }
                   }}
                   className="text-gray-500 hover:text-white text-xs font-medium transition-colors"
                >
                    Reset Settings
                </button>
            </div>
          </div>
        </section>

        <footer className="pt-8 border-t border-white/5 flex items-center justify-between text-gray-600 text-xs text-center pb-20">
            <p>© 2026 AEGIS Labs. All protections verified locally.</p>
            <p>Build 0.1.0-beta.23.4</p>
        </footer>
      </div>
    </div>
  );
};

export default Settings;
