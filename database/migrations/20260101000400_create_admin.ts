import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('admin', (table) => {
    table.specificType('id', 'CHAR(36)').primary();
    table.string('nama', 120).notNullable();
    table.string('email', 190).notNullable().unique('uq_admin_email');
    table.string('password_hash', 255).notNullable();
    table.string('role', 20).notNullable().defaultTo('admin');
    table.boolean('aktif').notNullable().defaultTo(true);
    table.datetime('last_login_at', { precision: 3 }).nullable();
    table.datetime('created_at', { precision: 3 }).notNullable();
    table.datetime('updated_at', { precision: 3 }).notNullable();
    table.index(['aktif', 'role'], 'idx_admin_aktif_role');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('admin');
}
