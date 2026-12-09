import 'dotenv/config';

export interface ServerConfig {
  port: number;
  clientOrigins: string[];
  nodeEnv: string;
}

function parseOrigins(raw: string | undefined): string[] {
  if (!raw || raw.trim() === '') {
    return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export const config: ServerConfig = {
  port: Number(process.env.PORT) || 10000,
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGIN),
  nodeEnv: process.env.NODE_ENV || 'development',
};
