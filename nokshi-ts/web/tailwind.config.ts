import type { Config } from 'tailwindcss';
export default {
  darkMode: 'class', content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: { extend: { colors: { gold: '#b8893b' }, fontFamily: { sans: ['var(--font-bn)', 'system-ui', 'sans-serif'] } } }, plugins: [],
} satisfies Config;
