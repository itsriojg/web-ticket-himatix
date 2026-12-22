import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('pesanan', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.specificType('acara_id', 'CHAR(36)').notNullable();
    table.string('kode_pesanan', 32).notNullable().unique('uq_pesanan_kode');
    table.string('link_token', 96).notNullable().unique('uq_pesanan_link_token');
    table.string('nama', 120).notNullable();
    table.string('nim', 40).notNullable();
    table.string('prodi', 120).notNullable();
    table.string('asal_kampus', 160).nullable();
    table.integer('nominal').unsigned().notNullable();
    table.integer('kode_unik').unsigned().notNullable();
    table.integer('total_nominal').unsigned().notNullable();
    table.string('bukti_bayar', 255).nullable();
    table.datetime('bukti_uploaded_at', { precision: 3 }).nullable();
    table.string('status', 20).notNullable().defaultTo('pending');
    table.datetime('expired_at', { precision: 3 }).notNullable();
    table.specificType('verified_by', 'CHAR(36)').nullable();
    table.datetime('verified_at', { precision: 3 }).nullable();
    table.text('catatan_admin').nullable();
    table.datetime('created_at', { precision: 3 }).notNullable();
    table.datetime('updated_at', { precision: 3 }).notNullable();

    table
      .foreign('acara_id', 'fk_pesanan_acara')
      .references('id')
      .inTable('acara')
      .onDelete('RESTRICT');
    table
      .foreign('verified_by', 'fk_pesanan_verified_by')
      .references('id')
      .inTable('admin')
      .onDelete('SET NULL');

    table.index(['nim', 'status'], 'idx_pesanan_nim_status');
    table.index(['status', 'expired_at'], 'idx_pesanan_status_expired');
    table.index(['status', 'total_nominal'], 'idx_pesanan_status_total');
    table.index(['created_at'], 'idx_pesanan_created');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('pesanan');
}
