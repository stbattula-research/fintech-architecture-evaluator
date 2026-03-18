/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0f1729',
          800: '#0a1020',
          700: '#1a2540',
          600: '#1e2d47',
        }
      }
    },
  },
  plugins: [],
}
