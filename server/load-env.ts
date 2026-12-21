import { existsSync } from "node:fs";
import { resolve } from "node:path";

// Load `.env` for local / self-hosted runs. Replit injects secrets into the
// process environment, so a missing `.env` file is expected there.
const envPath = resolve(process.cwd(), ".env");
if (existsSync(envPath)) {
  try {
    process.loadEnvFile(envPath);
  } catch (err) {
    console.warn("[env] Failed to load .env:", err);
  }
}
