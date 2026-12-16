/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Цвета берутся из CSS-токенов (src/index.css, раздел 14 design.md)
      colors: {
        iris: {
          DEFAULT: 'var(--iris)',
          hover: 'var(--iris-hover)',
          soft: 'var(--iris-soft)',
          line: 'var(--iris-line)',
        },
        ink: {
          DEFAULT: 'var(--ink)',
          2: 'var(--ink-2)',
          3: 'var(--ink-3)',
        },
        line: {
          DEFAULT: 'var(--line)',
          soft: 'var(--line-soft)',
        },
        hover: 'var(--hover)',
        cream: 'var(--cream)',
        surface: 'var(--surface)',
        good: {
          DEFAULT: 'var(--good)',
          text: 'var(--good-text)',
          bg: 'var(--good-bg)',
        },
        bad: {
          DEFAULT: 'var(--bad)',
          text: 'var(--bad-text)',
          bg: 'var(--bad-bg)',
        },
      },
      fontFamily: {
        display: ['Manrope', 'Segoe UI', 'system-ui', 'sans-serif'],
        body: ['Golos Text', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        sm: 'var(--r-sm)',
        md: 'var(--r-md)',
        lg: 'var(--r-lg)',
        pill: 'var(--r-pill)',
      },
      boxShadow: {
        1: 'var(--shadow-1)',
        2: 'var(--shadow-2)',
      },
      maxWidth: {
        container: 'var(--container)',
        reading: 'var(--reading)',
        form: 'var(--form)',
      },
      transitionDuration: {
        fast: '120ms',
        base: '150ms',
        slow: '200ms',
      },
    },
  },
  plugins: [],
}
