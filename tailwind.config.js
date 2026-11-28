/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./views/**/*.ejs', './src/**/*.js'],
  theme: {
    extend: {
      colors: {
        desa: { red: '#075b45', green: '#176d53', blue: '#4b947d', ink: '#073b2c', mist: '#f3f5f4' }
      },
      fontFamily: {
        sans: ['Arimo', 'sans-serif'],
        display: ['Merriweather', 'Georgia', 'serif']
      }
    }
  },
  plugins: []
};