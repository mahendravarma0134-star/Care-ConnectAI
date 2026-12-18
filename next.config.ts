import type { NextConfig } from 'next';
import fs from 'node:fs';
import path from 'node:path';

// Allow a single `.env.local` or `.env` in the parent workspace root to populate backend env
for (const filename of ['.env', '.env.local']) {
  const rootEnvPath = path.resolve(process.cwd(), '..', filename);
  if (fs.existsSync(rootEnvPath)) {
    const raw = fs.readFileSync(rootEnvPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
