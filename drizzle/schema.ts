import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

// Session metadata
export const collabSessions = sqliteTable('collab_sessions', {
  id: text('id').primaryKey(),
  formRoute: text('form_route').notNull(),
  submitMode: text('submit_mode').notNull().default('any'), // 'any' or 'consensus'
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

// Participants in each session
export const collabParticipants = sqliteTable('collab_participants', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: text('session_id').notNull().references(() => collabSessions.id, { onDelete: 'cascade' }),
  userToken: text('user_token').notNull(),
  userName: text('user_name').notNull(),
  userColor: text('user_color').notNull(),
  role: text('role').notNull().default('editor'), // 'editor' or 'supervisor'
  joinedAt: integer('joined_at', { mode: 'timestamp' }).notNull(),
  lastSeenAt: integer('last_seen_at', { mode: 'timestamp' }).notNull(),
  isReady: integer('is_ready', { mode: 'boolean' }).notNull().default(false),
}, (table) => ({
  sessionIdx: index('idx_participants_session').on(table.sessionId),
  uniqueUserPerSession: index('idx_participants_unique').on(table.sessionId, table.userToken),
}));

// Form field values
export const collabFormState = sqliteTable('collab_form_state', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: text('session_id').notNull().references(() => collabSessions.id, { onDelete: 'cascade' }),
  fieldName: text('field_name').notNull(),
  fieldValue: text('field_value'), // JSON-serialized value
  updatedBy: text('updated_by').notNull(), // User token who made the change
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  sessionIdx: index('idx_form_state_session').on(table.sessionId),
  uniqueFieldPerSession: index('idx_form_state_unique').on(table.sessionId, table.fieldName),
}));

// Awareness state (who's editing what)
export const collabAwareness = sqliteTable('collab_awareness', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sessionId: text('session_id').notNull().references(() => collabSessions.id, { onDelete: 'cascade' }),
  userToken: text('user_token').notNull(),
  focusedField: text('focused_field'), // NULL when no focus
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
}, (table) => ({
  sessionIdx: index('idx_awareness_session').on(table.sessionId),
  uniqueUserPerSession: index('idx_awareness_unique').on(table.sessionId, table.userToken),
}));

// Invite tokens
export const collabInvites = sqliteTable('collab_invites', {
  token: text('token').primaryKey(),
  sessionId: text('session_id').notNull().references(() => collabSessions.id, { onDelete: 'cascade' }),
  createdBy: text('created_by').notNull(), // User token of creator
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }), // NULL = never expires
  maxUses: integer('max_uses'), // NULL = unlimited
  useCount: integer('use_count').notNull().default(0),
  isRevoked: integer('is_revoked', { mode: 'boolean' }).notNull().default(false),
});

// Type exports
export type CollabSession = typeof collabSessions.$inferSelect;
export type NewCollabSession = typeof collabSessions.$inferInsert;

export type CollabParticipant = typeof collabParticipants.$inferSelect;
export type NewCollabParticipant = typeof collabParticipants.$inferInsert;

export type CollabFormState = typeof collabFormState.$inferSelect;
export type NewCollabFormState = typeof collabFormState.$inferInsert;

export type CollabAwareness = typeof collabAwareness.$inferSelect;
export type NewCollabAwareness = typeof collabAwareness.$inferInsert;

export type CollabInvite = typeof collabInvites.$inferSelect;
export type NewCollabInvite = typeof collabInvites.$inferInsert;
