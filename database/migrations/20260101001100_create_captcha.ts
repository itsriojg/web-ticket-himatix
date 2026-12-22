import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('captcha', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.string('jawaban_hash', 64).notNullable();
    table.datetime('expired_at', { precision: 3 }).notNullable();
    table.datetime('used_at', { precision: 3 }).nullable();
    table.datetime('created_at', { precision: 3 }).notNullable();
    table.index(['expired_at'], 'idx_captcha_expired');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('captcha');
}
