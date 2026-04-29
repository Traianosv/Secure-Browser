import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const Onboarding: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [step, setStep] = useState(0);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const steps = [
    {
      title: 'Welcome to Secure Browser',
      desc: 'Your identity is your choice. Secure Browser uses military-grade encryption and onion routing to keep you invisible.',
      icon: (
        <svg className="w-12 h-12 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A10.003 10.003 0 0012 3c1.268 0 2.39.63 3.068 1.593m-3.44 2.04l.054-.09A10.003 10.003 0 0012 3c1.268 0 2.39.63 3.068 1.593m-3.44 2.04l.054-.09A10.003 10.003 0 0012 3z" />
        </svg>
      )
    },
    {
      title: 'Active Defense',
      desc: 'Mask your typing patterns, mouse movements, and browser fingerprints in real-time. Anti-fingerprinting is always active.',
      icon: (
        <svg className="w-12 h-12 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      )
    },
    {
        title: 'Master Key',
        desc: 'All identities are stored in an AES-256 vault. Your master password never leaves this device.',
        icon: (
            <svg className="w-12 h-12 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
            </svg>
          )
    }
  ];

  return (
    <div className="fixed inset-0 z-[200] bg-[#0A0C10] flex items-center justify-center p-6">
      <div className="absolute top-0 left-0 w-full h-1 bg-white/5">
        <motion.div 
            className="h-full bg-teal-500" 
            animate={{ width: `${((step + 1) / steps.length) * 100}%` }}
        />
      </div>

      <div className="max-w-md w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.1, y: -20 }}
            transition={{ type: 'spring', damping: 20 }}
            className="text-center"
          >
            <div className="inline-flex items-center justify-center p-6 bg-white/5 rounded-[40px] mb-8 border border-white/5 shadow-2xl">
              {steps[step].icon}
            </div>

            <h1 className="text-3xl font-bold text-white mb-4">{steps[step].title}</h1>
            <p className="text-gray-400 leading-relaxed mb-12">{steps[step].desc}</p>

            {step === 2 && (
              <div className="space-y-4 mb-8 text-left">
                <input
                  type="password"
                  placeholder="Create master password..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-purple-500/50"
                />
                 <input
                  type="password"
                  placeholder="Confirm password..."
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white focus:outline-none focus:border-purple-500/50"
                />
              </div>
            )}

            <button
              onClick={() => {
                if (step === steps.length - 1) {
                  onComplete();
                } else {
                  setStep(s => s + 1);
                }
              }}
              disabled={step === 2 && (!password || password !== confirm)}
              className="w-full py-4 bg-white text-black font-bold rounded-2xl hover:bg-gray-200 transition-all disabled:opacity-20"
            >
              {step === steps.length - 1 ? 'Launch Aegis' : 'Continue'}
            </button>
          </motion.div>
        </AnimatePresence>

        <div className="mt-12 flex justify-center space-x-2">
          {steps.map((_, i) => (
            <div 
                key={i} 
                className={`h-1.5 rounded-full transition-all duration-500 ${i === step ? 'w-8 bg-white' : 'w-2 bg-white/10'}`} 
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
