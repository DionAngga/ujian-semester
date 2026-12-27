// Membuat hash scrypt untuk GURU_PASSWORD_HASH.
// Pemakaian: node scripts/hash-password.js "kata-sandi-guru"
// Jangan menulis kata sandi asli di dalam kode atau file yang ikut di-commit.
const { randomBytes, scryptSync } = require("crypto");
const { createInterface } = require("readline");

function buatHash(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

async function main() {
  let password = process.argv[2];
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await new Promise((resolve) => rl.question("Kata sandi guru: ", (value) => {
      rl.close();
      resolve(value);
    }));
  }
  const clean = String(password ?? "").trim();
  if (clean.length < 6) {
    console.error("Kata sandi minimal 6 karakter.");
    process.exit(1);
  }
  console.log("\nSalin baris ini ke environment GURU_PASSWORD_HASH:\n");
  console.log(buatHash(clean));
}

void main();
