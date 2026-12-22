import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('tiket', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.specificType('pesanan_id', 'CHAR(36)').notNullable();
    table.specificType('jenis_tiket_id', 'CHAR(36)').notNullable();
    table.specificType('anggota_tim_id', 'CHAR(36)').nullable();
    table.string('sesi', 40).notNullable();
    table.string('kode_qr', 96).notNullable().unique('uq_tiket_kode_qr');
    table.string('status', 20).notNullable().defaultTo('active');
    table.datetime('scanned_at', { precision: 3 }).nullable();
    table.specificType('scanned_by', 'CHAR(36)').nullable();
    table.datetime('created_at', { precision: 3 }).notNullable();
    table.datetime('updated_at', { precision: 3 }).notNullable();

    table
      .foreign('pesanan_id', 'fk_tiket_pesanan')
      .references('id')
      .inTable('pesanan')
      .onDelete('CASCADE');
    table
      .foreign('jenis_tiket_id', 'fk_tiket_jenis_tiket')
      .references('id')
      .inTable('jenis_tiket')
      .onDelete('RESTRICT');
    table
      .foreign('anggota_tim_id', 'fk_tiket_anggota_tim')
      .references('id')
      .inTable('anggota_tim')
      .onDelete('SET NULL');
    table
      .foreign('scanned_by', 'fk_tiket_scanned_by')
      .references('id')
      .inTable('admin')
      .onDelete('SET NULL');

    table.index(['pesanan_id'], 'idx_tiket_pesanan');
    table.index(['sesi', 'status'], 'idx_tiket_sesi_status');
    table.index(['anggota_tim_id'], 'idx_tiket_anggota');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('tiket');
}
