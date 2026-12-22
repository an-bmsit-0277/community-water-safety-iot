/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        abyss: '#060B12',
        'ink-800': '#080E18',
        surface: {
          1: '#0A111C',
          2: '#0F1926',
          3: '#142131',
        },
        'teal-core': '#14B8A6',
        'cyan-glow': '#22D3EE',
        cobalt: '#14B8A6',
        electric: '#22D3EE',
        ice: '#F1F5F9',
        'slate-blue': '#94A3B8',
        'muted-blue': '#64748B',
        offline: '#64748B',
        safe: '#34D399',
        warn: '#FBBF24',
        crit: '#F43F5E',
        signal: {
          normal: '#34D399',
          warning: '#FBBF24',
          critical: '#F43F5E',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        numeral: ['"Space Grotesk"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        panel: '16px',
      },
      boxShadow: {
        'glass-inner':
          'inset 0 1px 0 0 rgba(241, 245, 249, 0.04), 0 8px 24px -8px rgba(2, 6, 12, 0.55)',
        'electric-glow':
          '0 1px 2px 0 rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(34, 211, 238, 0.28)',
        'teal-glow':
          '0 1px 2px 0 rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(20, 184, 166, 0.28)',
        'warn-glow':
          '0 1px 2px 0 rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(251, 191, 36, 0.35)',
        'crit-glow':
          '0 1px 2px 0 rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(244, 63, 94, 0.42), 0 10px 24px -10px rgba(244, 63, 94, 0.25)',
        drawer: '-16px 0 48px -12px rgba(2, 6, 12, 0.78)',
      },
      transitionTimingFunction: {
        noomo: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        'crit-pulse': {
          '0%, 100%': {
            boxShadow: '0 0 0 0 rgba(244, 63, 94, 0.35)',
          },
          '50%': {
            boxShadow: '0 0 0 6px rgba(244, 63, 94, 0)',
          },
        },
        'signal-ping': {
          '0%': {
            transform: 'scale(1)',
            opacity: '0.7',
          },
          '75%, 100%': {
            transform: 'scale(2.15)',
            opacity: '0',
          },
        },
        'alert-slide-in': {
          '0%': {
            transform: 'translateX(-6px)',
            opacity: '0',
          },
          '100%': {
            transform: 'translateX(0)',
            opacity: '1',
          },
        },
        'value-tick': {
          '0%': {
            opacity: '0.55',
          },
          '100%': {
            opacity: '1',
          },
        },
      },
      animation: {
        'crit-pulse': 'crit-pulse 2s cubic-bezier(0.16, 1, 0.3, 1) infinite',
        'signal-ping': 'signal-ping 2.2s cubic-bezier(0.16, 1, 0.3, 1) infinite',
        'alert-slide-in': 'alert-slide-in 240ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'value-tick': 'value-tick 260ms ease-out',
      },
    },
  },
  plugins: [],
}
