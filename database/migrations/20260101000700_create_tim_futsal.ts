import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('tim_futsal', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.specificType('pesanan_id', 'CHAR(36)').notNullable().unique('uq_tim_futsal_pesanan');
    table.string('nama_tim', 120).notNullable();
    table.datetime('created_at', { precision: 3 }).notNullable();
    table.datetime('updated_at', { precision: 3 }).notNullable();

    table
      .foreign('pesanan_id', 'fk_tim_futsal_pesanan')
      .references('id')
      .inTable('pesanan')
      .onDelete('CASCADE');
    table.index(['nama_tim'], 'idx_tim_futsal_nama');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('tim_futsal');
}
