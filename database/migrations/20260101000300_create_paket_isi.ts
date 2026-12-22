import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('paket_isi', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.specificType('jenis_tiket_id', 'CHAR(36)').notNullable();
    table.string('sesi', 40).notNullable();
    table.string('nama_sesi', 120).notNullable();
    table.integer('urutan').unsigned().notNullable().defaultTo(0);

    table
      .foreign('jenis_tiket_id', 'fk_paket_isi_jenis_tiket')
      .references('id')
      .inTable('jenis_tiket')
      .onDelete('CASCADE');
    table.unique(['jenis_tiket_id', 'sesi'], 'uq_paket_isi_sesi');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('paket_isi');
}
