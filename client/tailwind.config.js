/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          900: '#05070b',
          800: '#0a0e15',
          700: '#10151f',
          600: '#161c28',
          500: '#1d2533',
        },
        line: {
          DEFAULT: 'rgba(255,255,255,0.06)',
          strong: 'rgba(255,255,255,0.12)',
        },
        ink: {
          100: '#e6edf3',
          200: '#b6c0cc',
          300: '#7d8896',
          400: '#525d6b',
          500: '#2f3641',
        },
        accent: {
          cyan: '#22d3ee',
          green: '#34d399',
          red: '#f87171',
          amber: '#fbbf24',
          violet: '#a78bfa',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(34,211,238,0.25), 0 0 24px -4px rgba(34,211,238,0.35)',
        glowRed: '0 0 0 1px rgba(248,113,113,0.3), 0 0 24px -4px rgba(248,113,113,0.4)',
        glowGreen: '0 0 0 1px rgba(52,211,153,0.25), 0 0 24px -4px rgba(52,211,153,0.35)',
      },
      animation: {
        pulseDot: 'pulseDot 2s ease-in-out infinite',
        scan: 'scan 6s linear infinite',
        fadein: 'fadein 0.4s ease-out',
      },
      keyframes: {
        pulseDot: {
          '0%, 100%': { opacity: 1, transform: 'scale(1)' },
          '50%': { opacity: 0.4, transform: 'scale(0.85)' },
        },
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        fadein: {
          '0%': { opacity: 0, transform: 'translateY(4px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
