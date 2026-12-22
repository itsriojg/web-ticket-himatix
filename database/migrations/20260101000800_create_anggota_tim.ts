import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('anggota_tim', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.specificType('tim_id', 'CHAR(36)').notNullable();
    table.string('nama', 120).notNullable();
    table.string('nim', 40).notNullable();
    table.string('prodi', 120).notNullable();
    table.string('peran', 30).notNullable().defaultTo('pemain');
    table.boolean('aktif').notNullable().defaultTo(true);
    table.integer('urutan').unsigned().notNullable().defaultTo(0);
    table.datetime('created_at', { precision: 3 }).notNullable();
    table.datetime('updated_at', { precision: 3 }).notNullable();

    table
      .foreign('tim_id', 'fk_anggota_tim_tim')
      .references('id')
      .inTable('tim_futsal')
      .onDelete('CASCADE');
    table.index(['tim_id', 'aktif'], 'idx_anggota_tim_aktif');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('anggota_tim');
}
