import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('pesanan_status_log', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.specificType('pesanan_id', 'CHAR(36)').notNullable();
    table.specificType('admin_id', 'CHAR(36)').nullable();
    table.string('dari_status', 20).nullable();
    table.string('ke_status', 20).notNullable();
    table.text('catatan').nullable();
    table.datetime('created_at', { precision: 3 }).notNullable();

    table
      .foreign('pesanan_id', 'fk_status_log_pesanan')
      .references('id')
      .inTable('pesanan')
      .onDelete('CASCADE');
    table
      .foreign('admin_id', 'fk_status_log_admin')
      .references('id')
      .inTable('admin')
      .onDelete('SET NULL');
    table.index(['pesanan_id', 'created_at'], 'idx_status_log_pesanan_created');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('pesanan_status_log');
}
