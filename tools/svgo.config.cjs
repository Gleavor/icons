// Tidy the generated path data without changing the drawing.
module.exports = {
  multipass: true,
  floatPrecision: 2,
  plugins: [
    { name: "preset-default", params: { overrides: { removeViewBox: false } } },
  ],
};
