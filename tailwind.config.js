/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './renderer/index.html',
    './renderer/src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: '#0D0F14',
        surface: {
          DEFAULT: '#161920',
          light: '#1C1F2A',
          lighter: '#232735',
        },
        border: {
          DEFAULT: '#1E2330',
          light: '#2A3048',
        },
        accent: {
          DEFAULT: '#00D4FF',
          dim: 'rgba(0, 212, 255, 0.15)',
          glow: 'rgba(0, 212, 255, 0.25)',
        },
        success: {
          DEFAULT: '#00FF9F',
          dim: 'rgba(0, 255, 159, 0.15)',
        },
        warning: {
          DEFAULT: '#FFB800',
          dim: 'rgba(255, 184, 0, 0.15)',
        },
        danger: {
          DEFAULT: '#FF3B3B',
          dim: 'rgba(255, 59, 59, 0.15)',
        },
        text: {
          DEFAULT: '#E8EAED',
          secondary: '#8B92A8',
          muted: '#4A5068',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.875rem' }],
      },
      borderRadius: {
        'sm': '4px',
        'md': '6px',
        'lg': '8px',
        'xl': '12px',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'spin-slow': 'spin 1.5s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
      },
    },
  },
  plugins: [],
};
