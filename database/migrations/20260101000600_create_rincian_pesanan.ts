import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('rincian_pesanan', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.specificType('pesanan_id', 'CHAR(36)').notNullable();
    table.specificType('jenis_tiket_id', 'CHAR(36)').notNullable();
    table.integer('qty').unsigned().notNullable();
    table.integer('harga_satuan').unsigned().notNullable();
    table.integer('subtotal').unsigned().notNullable();

    table
      .foreign('pesanan_id', 'fk_rincian_pesanan')
      .references('id')
      .inTable('pesanan')
      .onDelete('CASCADE');
    table
      .foreign('jenis_tiket_id', 'fk_rincian_jenis_tiket')
      .references('id')
      .inTable('jenis_tiket')
      .onDelete('RESTRICT');
    table.unique(['pesanan_id', 'jenis_tiket_id'], 'uq_rincian_pesanan_jenis');
    table.index(['jenis_tiket_id'], 'idx_rincian_jenis_tiket');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('rincian_pesanan');
}
