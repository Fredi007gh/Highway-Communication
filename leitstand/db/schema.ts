import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';
export const records = sqliteTable('ceo_records', { id:text('id').primaryKey(), owner:text('owner').notNull(), data:text('data').notNull(), revision:integer('revision').notNull().default(1) });
export const importedRecords = sqliteTable('ceo_imported_records', { id:text('id').primaryKey(), data:text('data').notNull() });
export const syncSnapshots = sqliteTable('ceo_sync_snapshot', {id:text('id').primaryKey(),data:text('data').notNull(),revision:integer('revision').notNull()});

export const taskHandoffs=sqliteTable('ceo_task_handoffs',{
 id:text('id').primaryKey().notNull(),actorId:text('actor_id').notNull(),recordId:text('record_id').notNull(),draftRevision:integer('draft_revision').notNull(),approvedPayload:text('approved_payload').notNull(),state:text('state').notNull(),taskId:text('task_id'),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()
},t=>[uniqueIndex('handoff_actor_record').on(t.actorId,t.recordId)]);
