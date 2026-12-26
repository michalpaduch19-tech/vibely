import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import type { VpsServerConfig } from './vpsMigrationConfig.ts';

let pool: Pool | null = null;
let poolConnectionString = '';

export function getVpsPool(config: VpsServerConfig): Pool {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is not configured for VPS PostgreSQL backend.');
  }
  if (!pool || poolConnectionString !== config.databaseUrl) {
    pool = new Pool({
      connectionString: config.databaseUrl,
      max: 15,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
    });
    poolConnectionString = config.databaseUrl;
  }
  return pool;
}

export async function vpsQuery<T extends QueryResultRow = QueryResultRow>(
  config: VpsServerConfig,
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const db = getVpsPool(config);
  return db.query<T>(text, params);
}

export async function withVpsTransaction<T>(
  config: VpsServerConfig,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getVpsPool(config).connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function checkVpsDbHealth(config: VpsServerConfig): Promise<boolean> {
  if (!config.databaseUrl) return false;
  try {
    const res = await vpsQuery<{ ok: number }>(config, 'SELECT 1 AS ok');
    return res.rows[0]?.ok === 1;
  } catch {
    return false;
  }
}
