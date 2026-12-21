/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        abyss: '#040812',
        'ink-800': '#091122',
        surface: {
          1: '#091122',
          2: '#0E1A33',
        },
        cobalt: '#2563EB',
        electric: '#38BDF8',
        ice: '#F0F6FF',
        'slate-blue': '#94A8C7',
        'muted-blue': '#526787',
        safe: '#10B981',
        warn: '#F59E0B',
        crit: '#EF4444',
        signal: {
          normal: '#10B981',
          warning: '#F59E0B',
          critical: '#EF4444',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        numeral: ['"Fraunces"', '"Space Grotesk"', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'glass-inner':
          'inset 0 1px 0 0 rgba(255, 255, 255, 0.06), 0 24px 48px -16px rgba(2, 6, 23, 0.72)',
        'electric-glow':
          '0 0 0 1px rgba(56, 189, 248, 0.35), 0 0 28px -4px rgba(37, 99, 235, 0.55)',
        'crit-glow':
          '0 0 0 1px rgba(239, 68, 68, 0.45), 0 0 32px -6px rgba(239, 68, 68, 0.5)',
        drawer: '-24px 0 64px -12px rgba(2, 6, 23, 0.85)',
      },
      transitionTimingFunction: {
        noomo: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        'crit-pulse': {
          '0%, 100%': {
            transform: 'scale(1)',
            boxShadow: '0 0 0 0 rgba(239, 68, 68, 0.45)',
          },
          '50%': {
            transform: 'scale(1.03)',
            boxShadow: '0 0 0 10px rgba(239, 68, 68, 0)',
          },
        },
        'breach-pulse': {
          '0%, 100%': {
            transform: 'scale(1)',
            boxShadow: '0 0 0 0 rgba(239, 68, 68, 0.45)',
          },
          '50%': {
            transform: 'scale(1.03)',
            boxShadow: '0 0 0 10px rgba(239, 68, 68, 0)',
          },
        },
        'signal-ping': {
          '0%': {
            transform: 'scale(1)',
            opacity: '0.8',
          },
          '75%, 100%': {
            transform: 'scale(2.4)',
            opacity: '0',
          },
        },
      },
      animation: {
        'crit-pulse': 'crit-pulse 1.6s cubic-bezier(0.16, 1, 0.3, 1) infinite',
        'breach-pulse': 'breach-pulse 1.6s cubic-bezier(0.16, 1, 0.3, 1) infinite',
        'signal-ping': 'signal-ping 1.8s cubic-bezier(0.16, 1, 0.3, 1) infinite',
      },
    },
  },
  plugins: [],
}
