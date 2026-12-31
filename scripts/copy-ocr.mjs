// Copies the OCR files out of node_modules so the site serves them itself.
import { copyFileSync, mkdirSync } from "node:fs";

const to = "public/ocr";
const files = [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js/dist/worker.min.js.LICENSE.txt",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
];

mkdirSync(to, { recursive: true });
for (const file of files) copyFileSync(`node_modules/${file}`, `${to}/${file.split("/").pop()}`);
