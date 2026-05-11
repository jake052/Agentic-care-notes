import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        cream:  '#F4F2ED',
        bark:   '#4A443D',
        walnut: '#5C554D',
        stone:  '#958E85',
        pampas: '#EAE6DF',
        sage: {
          DEFAULT: '#7A9A7E',
          dark:    '#6B896F',
        },
        'muted-red': '#B85C5C',
        'sage-tint': '#EEF3EE',
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        sans:  ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 12px rgba(0,0,0,0.04)',
      },
    },
  },
  plugins: [],
};

export default config;
