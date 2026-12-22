import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('acara', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.string('nama', 160).notNullable();
    table.string('slug', 160).notNullable().unique('uq_acara_slug');
    table.text('deskripsi').notNullable();
    table.datetime('tanggal_mulai', { precision: 3 }).notNullable();
    table.datetime('tanggal_selesai', { precision: 3 }).notNullable();
    table.string('lokasi', 255).notNullable();
    table.string('alamat', 500).nullable();
    table.string('qris_image_path', 255).nullable();
    table.string('qris_nama', 120).nullable();
    table.string('whatsapp_admin', 30).nullable();
    table.integer('expiry_hours').unsigned().notNullable().defaultTo(24);
    table.datetime('penjualan_buka_at', { precision: 3 }).nullable();
    table.datetime('penjualan_tutup_at', { precision: 3 }).nullable();
    table.boolean('aktif').notNullable().defaultTo(true);
    table.datetime('created_at', { precision: 3 }).notNullable();
    table.datetime('updated_at', { precision: 3 }).notNullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('acara');
}
