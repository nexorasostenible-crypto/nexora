const nextConfig = {
  serverExternalPackages: ['tesseract.js', 'tesseract.js-core', 'sharp', 'pdf-parse', '@tesseract.js-data/spa'],
  outputFileTracingIncludes: {
    '/api/recibos/pdf-worker': ['./node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs'],
    '/api/recibos': [
      './node_modules/tesseract.js/src/**/*',
      './node_modules/regenerator-runtime/**/*',
      './node_modules/is-url/**/*',
      './node_modules/bmp-js/**/*',
      './node_modules/wasm-feature-detect/**/*',
      './node_modules/tesseract.js-core/**/*',
      './node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz',
    ],
  },
};

export default nextConfig;
