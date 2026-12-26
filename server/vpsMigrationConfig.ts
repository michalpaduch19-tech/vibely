export interface VpsServerConfig {
  provider: 'firebase' | 'vps';
  databaseUrl: string;
  redisUrl: string;
  uploadsDir: string;
  publicBaseUrl: string;
  jwtSecret: string;
  jwtRefreshSecret: string;
  maxUploadBytes: number;
  corsOrigins: string[];
}

export function loadVpsServerConfig(): VpsServerConfig {
  const provider =
    (process.env.BACKEND_PROVIDER || 'firebase').trim().toLowerCase() === 'vps'
      ? 'vps'
      : 'firebase';

  const corsRaw = (process.env.CORS_ORIGINS || '').trim();
  const corsOrigins = corsRaw
    ? corsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const maxUploadMb = Math.max(
    5,
    Math.min(250, Number(process.env.MAX_UPLOAD_MB || '50') || 50)
  );

  return {
    provider,
    databaseUrl: (process.env.DATABASE_URL || '').trim(),
    redisUrl: (process.env.REDIS_URL || '').trim(),
    uploadsDir: (process.env.UPLOADS_DIR || '/var/lib/vibely/uploads').trim(),
    publicBaseUrl: (process.env.APP_URL || '').trim().replace(/\/+$/, ''),
    jwtSecret: (process.env.JWT_SECRET || '').trim(),
    jwtRefreshSecret: (process.env.JWT_REFRESH_SECRET || '').trim(),
    maxUploadBytes: maxUploadMb * 1024 * 1024,
    corsOrigins,
  };
}

export function assertVpsConfigReady(config: VpsServerConfig): void {
  if (config.provider !== 'vps') return;
  const missing: string[] = [];
  if (!config.databaseUrl) missing.push('DATABASE_URL');
  if (!config.jwtSecret) missing.push('JWT_SECRET');
  if (!config.publicBaseUrl) missing.push('APP_URL');
  if (missing.length > 0) {
    throw new Error(
      `VPS mode enabled, but missing required environment variables: ${missing.join(', ')}`
    );
  }
}
