/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        abyss: '#04080F',
        'ink-800': '#070D19',
        surface: {
          1: '#0B1220',
          2: '#0D1626',
          3: '#132036',
        },
        'teal-core': '#14B8A6',
        'cyan-glow': '#22D3EE',
        cobalt: '#14B8A6',
        electric: '#22D3EE',
        ice: '#F0FDFA',
        'slate-blue': '#94A3B8',
        'muted-blue': '#64748B',
        safe: '#14B8A6',
        warn: '#F59E0B',
        crit: '#EF4444',
        signal: {
          normal: '#14B8A6',
          warning: '#F59E0B',
          critical: '#EF4444',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        numeral: ['"Space Grotesk"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'glass-inner':
          'inset 0 1px 0 0 rgba(45, 212, 191, 0.14), 0 24px 48px -16px rgba(2, 6, 16, 0.78)',
        'electric-glow':
          '0 0 0 1px rgba(34, 211, 238, 0.36), 0 0 28px -4px rgba(20, 184, 166, 0.52)',
        'teal-glow':
          '0 0 0 1px rgba(45, 212, 191, 0.32), 0 0 26px -6px rgba(20, 184, 166, 0.45)',
        'warn-glow':
          '0 0 0 1px rgba(245, 158, 11, 0.4), 0 0 28px -6px rgba(245, 158, 11, 0.45)',
        'crit-glow':
          '0 0 0 1px rgba(239, 68, 68, 0.48), 0 0 32px -6px rgba(239, 68, 68, 0.55)',
        drawer: '-24px 0 64px -12px rgba(2, 6, 16, 0.9)',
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
            transform: 'scale(1.02)',
            boxShadow: '0 0 0 10px rgba(239, 68, 68, 0)',
          },
        },
        'breach-pulse': {
          '0%, 100%': {
            transform: 'scale(1)',
            boxShadow: '0 0 0 0 rgba(239, 68, 68, 0.45)',
          },
          '50%': {
            transform: 'scale(1.02)',
            boxShadow: '0 0 0 10px rgba(239, 68, 68, 0)',
          },
        },
        'signal-ping': {
          '0%': {
            transform: 'scale(1)',
            opacity: '0.85',
          },
          '75%, 100%': {
            transform: 'scale(2.5)',
            opacity: '0',
          },
        },
        'alert-slide-in': {
          '0%': {
            transform: 'translateX(-10px)',
            opacity: '0',
          },
          '100%': {
            transform: 'translateX(0)',
            opacity: '1',
          },
        },
        'ring-breathe': {
          '0%, 100%': {
            opacity: '0.55',
            transform: 'scale(1)',
          },
          '50%': {
            opacity: '1',
            transform: 'scale(1.04)',
          },
        },
      },
      animation: {
        'crit-pulse': 'crit-pulse 1.6s cubic-bezier(0.16, 1, 0.3, 1) infinite',
        'breach-pulse': 'breach-pulse 1.6s cubic-bezier(0.16, 1, 0.3, 1) infinite',
        'signal-ping': 'signal-ping 1.8s cubic-bezier(0.16, 1, 0.3, 1) infinite',
        'alert-slide-in': 'alert-slide-in 420ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'ring-breathe': 'ring-breathe 2.6s cubic-bezier(0.16, 1, 0.3, 1) infinite',
      },
    },
  },
  plugins: [],
}
