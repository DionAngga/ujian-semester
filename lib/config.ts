export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

function readEnv(name: string) {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

export function sessionSecret() {
  const secret = readEnv("SESSION_SECRET");
  if (secret.length < 16) {
    throw new ConfigError("SESSION_SECRET belum diatur di environment server.");
  }
  return secret;
}

export function guruUsername() {
  return readEnv("GURU_USERNAME") || "guru";
}

export function guruPasswordHash() {
  const hash = readEnv("GURU_PASSWORD_HASH");
  if (!hash) {
    throw new ConfigError("GURU_PASSWORD_HASH belum diatur di environment server.");
  }
  return hash;
}

export function googleConfig() {
  const clientEmail = readEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  const privateKey = readEnv("GOOGLE_PRIVATE_KEY").replace(/\\n/g, "\n");
  const spreadsheetId = readEnv("SPREADSHEET_ID");
  const driveFolderId = readEnv("DRIVE_FOLDER_ID");
  const missing: string[] = [];
  if (!clientEmail) missing.push("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  if (!privateKey) missing.push("GOOGLE_PRIVATE_KEY");
  if (!spreadsheetId) missing.push("SPREADSHEET_ID");
  if (!driveFolderId) missing.push("DRIVE_FOLDER_ID");
  if (missing.length) {
    throw new ConfigError(`Konfigurasi server belum lengkap: ${missing.join(", ")}.`);
  }
  if (!/^[A-Za-z0-9_-]+$/.test(spreadsheetId)) {
    throw new ConfigError("SPREADSHEET_ID tidak valid.");
  }
  if (!/^[A-Za-z0-9_-]+$/.test(driveFolderId)) {
    throw new ConfigError("DRIVE_FOLDER_ID tidak valid.");
  }
  return { clientEmail, privateKey, spreadsheetId, driveFolderId };
}

export function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ConfigError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
