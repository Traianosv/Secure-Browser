import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface OnboardingProps {
  onComplete: () => void;
}

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [step, setStep] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const nextStep = () => setStep(s => s + 1);

  const steps = [
    {
      title: "Welcome to Aegis",
      desc: "The world's first decentralized, anti-detection browser. Private by default. Secure by design.",
      icon: (
        <svg className="w-16 h-16 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      )
    },
    {
      title: "Secure Your Vault",
      desc: "Set a master password to encrypt your identity profiles and disposable emails. We never see this.",
      isPassword: true
    },
    {
      title: "Choose Protection",
      desc: "Select your baseline anonymity level. You can change this anytime in settings.",
      isPresets: true
    }
  ];

  return (
    <div className="fixed inset-0 z-[200] bg-[#0D0F14] flex items-center justify-center p-8">
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 1.1, y: -20 }}
          className="max-w-md w-full text-center space-y-8"
        >
          {steps[step].icon && (
            <div className="flex justify-center mb-12">
              <div className="w-32 h-32 bg-teal-500/5 rounded-full flex items-center justify-center border border-teal-500/10">
                {steps[step].icon}
              </div>
            </div>
          )}

          <div className="space-y-4">
            <h1 className="text-4xl font-black text-white tracking-tight">{steps[step].title}</h1>
            <p className="text-gray-500 leading-relaxed text-lg">{steps[step].desc}</p>
          </div>

          {steps[step].isPassword && (
            <div className="space-y-4">
              <input 
                type="password" 
                placeholder="Master Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-teal-500/50"
              />
              <input 
                type="password" 
                placeholder="Confirm Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-teal-500/50"
              />
            </div>
          )}

          {steps[step].isPresets && (
            <div className="grid grid-cols-1 gap-4 text-left">
              <button 
                onClick={onComplete}
                className="group p-6 bg-white/5 border border-white/10 rounded-3xl hover:border-teal-500/30 transition-all text-left"
              >
                <h3 className="text-white font-bold mb-1">Standard Protection</h3>
                <p className="text-xs text-gray-500">VPN / Direct routing with basic behavioral masking.</p>
              </button>
              <button 
                onClick={onComplete}
                className="group p-6 bg-teal-500/10 border border-teal-500/30 rounded-3xl hover:bg-teal-500/20 transition-all text-left"
              >
                <h3 className="text-teal-400 font-bold mb-1">Maximum Anonymity</h3>
                <p className="text-xs text-teal-400/60">Strict Tor-only routing with full fingerprint spoofing.</p>
              </button>
            </div>
          )}

          {!steps[step].isPresets && (
            <button 
              disabled={steps[step].isPassword && (!password || password !== confirmPassword)}
              onClick={nextStep}
              className="w-full bg-teal-500 hover:bg-teal-400 disabled:bg-gray-700 text-white font-bold py-5 rounded-2xl text-xl transition-all shadow-2xl shadow-teal-500/20"
            >
              Get Started
            </button>
          )}

          <div className="flex justify-center space-x-2">
            {steps.map((_, i) => (
              <div key={i} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-8 bg-teal-500' : 'w-2 bg-white/10'}`} />
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
