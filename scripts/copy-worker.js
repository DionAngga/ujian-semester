const fs = require("fs");
const path = require("path");

const candidates = [
  "pdfjs-dist/build/pdf.worker.min.mjs",
  "pdfjs-dist/build/pdf.worker.mjs",
  "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
];

const src = candidates
  .map((rel) => path.join(__dirname, "..", "node_modules", rel))
  .find((file) => fs.existsSync(file));

if (!src) {
  console.warn("pdf.worker tidak ditemukan, lewati salin worker.");
  process.exit(0);
}

const dest = path.join(__dirname, "..", "public", "pdf.worker.min.mjs");
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.copyFileSync(src, dest);
console.log("pdf.worker disalin ke public/pdf.worker.min.mjs");
