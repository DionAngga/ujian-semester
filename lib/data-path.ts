import path from "path";

export function dataDir() {
  if (process.env.VERCEL) return path.join("/tmp", "bank-soal");
  return path.join(process.cwd(), "data");
}

export function dataPath(...parts: string[]) {
  return path.join(dataDir(), ...parts);
}
