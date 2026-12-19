import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

function resolveSecret(name, minLength = 16) {
  const val = process.env[name];
  if (val && val.length >= minLength) {
    return val;
  }
  if (isProduction) {
    throw new Error(`Missing or insecure required environment variable: ${name} (min ${minLength} chars)`);
  }
  // Ephemeral random secret for local development/testing when .env isn't configured yet.
  // Never persists across restarts in dev and is forbidden in production.
  return crypto.randomBytes(32).toString('hex');
}

export const env = {
  NODE_ENV: nodeEnv,
  isProduction,
  isTest,
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || '',
  USE_IN_MEMORY_DB: process.env.USE_IN_MEMORY_DB === 'true',
  JWT_SECRET: resolveSecret('JWT_SECRET', 16),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  SECRET_HASH_KEY: resolveSecret('SECRET_HASH_KEY', 16),
  CLIENT_URLS: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  COOKIE_NAME: process.env.COOKIE_NAME || 'rg_token',
  COOKIE_SECURE: process.env.COOKIE_SECURE === 'true' || isProduction,
  COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE || 'lax',
  BCRYPT_ROUNDS: Number(process.env.BCRYPT_ROUNDS) || (isTest ? 4 : isProduction ? 12 : 10),
};
