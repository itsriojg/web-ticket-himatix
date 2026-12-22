import path from 'node:path';
import { execSync } from 'node:child_process';
import mysql from 'mysql2/promise';

const DB_HOST = process.env.DB_HOST ?? '127.0.0.1';
const DB_PORT = Number(process.env.DB_PORT ?? 3307);
const DB_USER = process.env.DB_USER ?? 'exporia';
const DB_PASSWORD = process.env.DB_PASSWORD ?? '';
const ADMIN_USER = process.env.DB_TEST_ADMIN_USER ?? 'root';
const ADMIN_PASSWORD = process.env.DB_TEST_ADMIN_PASSWORD ?? DB_PASSWORD;
const TEST_DB = 'db_exporia_test';

export default async function globalSetup(): Promise<void> {
  // Akun aplikasi tidak memakai root; koneksi admin hanya untuk provisioning DB test.
  const connection = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: ADMIN_USER,
    password: ADMIN_PASSWORD,
    multipleStatements: false,
  });

  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${TEST_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await connection.query(`GRANT ALL PRIVILEGES ON \`${TEST_DB}\`.* TO ?@'%'`, [DB_USER]).catch(async () => {
    // Bila host user berbeda (mis. localhost), coba tanpa host wildcard.
    await connection.query(`GRANT ALL PRIVILEGES ON \`${TEST_DB}\`.* TO ?@'localhost'`, [DB_USER]).catch(() => undefined);
  });
  await connection.query('FLUSH PRIVILEGES').catch(() => undefined);
  await connection.end();

  const cwd = path.resolve(__dirname, '..');
  const env = {
    ...process.env,
    NODE_ENV: 'test',
    DB_HOST,
    DB_PORT: String(DB_PORT),
    DB_USER,
    DB_PASSWORD,
    DB_NAME: TEST_DB,
    DATABASE_URL: '',
    JWT_ACCESS_SECRET: 'exporia-test-access-secret-minimum-32-chars',
  };

  execSync('npx tsx src/database/reset.ts', { cwd, env, stdio: 'inherit' });
}
