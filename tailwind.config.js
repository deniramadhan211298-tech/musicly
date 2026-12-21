/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          base: '#0b0f19',
          surface: '#151b26',
          elevated: '#1c2433',
          hover: '#232d40',
        },
        accent: {
          DEFAULT: '#00ffaa',
          hover: '#33ffbb',
          dim: 'rgba(0, 255, 170, 0.14)',
          glow: 'rgba(0, 255, 170, 0.35)',
        },
        ink: {
          primary: '#f8fafc',
          secondary: '#cbd5e1',
          muted: '#94a3b8',
          subtle: '#64748b',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['"Outfit"', '"Plus Jakarta Sans"', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0, 0, 0, 0.45)',
        glow: '0 0 24px rgba(0, 255, 170, 0.32)',
        player: '0 -8px 40px rgba(0, 0, 0, 0.65)',
      },
      keyframes: {
        eqBar: {
          '0%, 100%': { transform: 'scaleY(0.28)' },
          '50%': { transform: 'scaleY(1)' },
        },
        fadeIn: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        sheetUp: {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        toastIn: {
          from: { opacity: '0', transform: 'translateY(16px) scale(0.96)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        'eq-1': 'eqBar 0.72s ease-in-out infinite',
        'eq-2': 'eqBar 0.56s ease-in-out 0.14s infinite',
        'eq-3': 'eqBar 0.84s ease-in-out 0.28s infinite',
        'fade-in': 'fadeIn 0.28s ease-out both',
        'sheet-up': 'sheetUp 0.32s cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 1.6s linear infinite',
        'toast-in': 'toastIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
