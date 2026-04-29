/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'Inter', 'sans-serif'],
        mono: ['DM Mono', 'monospace'],
      },
      colors: {
        accent: '#2B7AF6',
        'accent-light': '#60A5FA',
        'accent2': '#93C5FD',
      },
      keyframes: {
        pulseGlow: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.5' } },
        speakPulse: {
          '0%,100%': { transform: 'scale(1)', boxShadow: '0 0 0 15px rgba(56,189,248,0.15)' },
          '50%': { transform: 'scale(1.08)', boxShadow: '0 0 0 25px rgba(56,189,248,0.25)' },
        },
        idleGlow: { '0%,100%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.04)' } },
        modernWave: { '0%,100%': { height: '8px', opacity: '0.4' }, '50%': { height: '32px', opacity: '1' } },
        fadeInMsg: { from: { opacity: '0', transform: 'translateY(4px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        fadeSlideUp: { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        spin: { from: { transform: 'rotate(0deg)' }, to: { transform: 'rotate(360deg)' } },
        blink: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.4' } },
      },
      animation: {
        'pulse-glow': 'pulseGlow 2s infinite',
        'speak-pulse': 'speakPulse 1.1s ease-in-out infinite',
        'idle-glow': 'idleGlow 6s ease-in-out infinite',
        'modern-wave': 'modernWave 1.2s ease-in-out infinite',
        'fade-in-msg': 'fadeInMsg 0.3s ease-out',
        'fade-slide-up': 'fadeSlideUp 0.4s ease',
        'spin-slow': 'spin 12s linear infinite',
        'spin-reverse': 'spin 16s linear infinite reverse',
        'blink': 'blink 1s infinite',
      },
    },
  },
  plugins: [],
}
