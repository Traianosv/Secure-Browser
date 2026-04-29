import React from 'react';
import { motion } from 'framer-motion';

const About: React.FC = () => {
  const version = "0.1.0-beta.23.4";
  const buildHash = "sha256:7f...a92b";

  return (
    <div className="p-12 max-w-4xl mx-auto space-y-16">
      <div className="text-center space-y-4">
        <div className="flex justify-center mb-8">
          <div className="w-24 h-24 bg-gradient-to-br from-teal-400 to-cyan-500 rounded-[32px] flex items-center justify-center shadow-2xl">
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
        </div>
        <h1 className="text-5xl font-black text-white tracking-tight">AEGIS <span className="text-teal-400">SECURE</span></h1>
        <p className="text-gray-500 text-lg">Decentralized Privacy Infrastructure v{version}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="p-8 bg-white/5 border border-white/10 rounded-[32px] space-y-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Build Information</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-400">Version</span>
              <span className="text-sm text-white font-mono">{version}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-400">Build Channel</span>
              <span className="text-sm text-teal-400 font-bold uppercase">Beta Canary</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-400">Integrity Hash</span>
              <span className="text-sm text-gray-500 font-mono truncate max-w-[120px]">{buildHash}</span>
            </div>
            <div className="pt-2">
              <div className="inline-flex items-center space-x-2 px-3 py-1 bg-green-500/10 border border-green-500/20 rounded-full text-green-400 text-[10px] font-bold">
                 <span>✓ Reproducible Build Verified</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-8 bg-white/5 border border-white/10 rounded-[32px] space-y-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Licensing</h3>
          <div className="space-y-4">
            <p className="text-sm text-gray-400 leading-relaxed">
              AEGIS is open source software released under the <span className="text-white font-bold underline">MIT License</span>. 
              All privacy components are auditable and source-available.
            </p>
            <div className="flex space-x-4">
              <button className="text-xs text-teal-400 font-bold hover:underline">Source Code</button>
              <button className="text-xs text-teal-400 font-bold hover:underline">Security Audit</button>
            </div>
          </div>
        </div>
      </div>

      <div className="text-center pb-20">
        <p className="text-xs text-gray-700 max-w-sm mx-auto leading-relaxed">
          Built with privacy by design. No telemetry. No central servers. 
          Your browser is your node.
        </p>
      </div>
    </div>
  );
};

export default About;
