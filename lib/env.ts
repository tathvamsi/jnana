/** Loads .env.local and .env for the scripts. Values already set are kept. */
import { existsSync } from "node:fs";
import path from "node:path";

export function loadEnv(root: string) {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(root, name);
    if (existsSync(file)) process.loadEnvFile(file);
  }
}
