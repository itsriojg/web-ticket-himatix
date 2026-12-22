import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('jenis_tiket', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.specificType('acara_id', 'CHAR(36)').notNullable();
    table.string('kode', 30).notNullable();
    table.string('nama', 120).notNullable();
    table.text('deskripsi').nullable();
    table.integer('harga').unsigned().notNullable();
    table.integer('kuota').unsigned().nullable();
    table.boolean('aktif').notNullable().defaultTo(true);
    table.integer('urutan').unsigned().notNullable().defaultTo(0);
    table.datetime('created_at', { precision: 3 }).notNullable();
    table.datetime('updated_at', { precision: 3 }).notNullable();

    table
      .foreign('acara_id', 'fk_jenis_tiket_acara')
      .references('id')
      .inTable('acara')
      .onDelete('CASCADE');
    table.unique(['acara_id', 'kode'], 'uq_jenis_tiket_acara_kode');
    table.index(['acara_id', 'urutan'], 'idx_jenis_tiket_urutan');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('jenis_tiket');
}
