/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        clinical: {
          bg: '#F8FAFC',
          teal: '#0F766E',
          tealLight: '#CCFBF1',
          coral: '#E11D48',
          coralLight: '#FFE4E6',
        },
      },
    },
  },
  plugins: [],
}
