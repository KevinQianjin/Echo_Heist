import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const demoOwner = sqliteTable("demo_owner", {
  slot: integer("slot").primaryKey(),
  player: text("player").notNull(),
});

export const scores = sqliteTable("scores", {
  player: text("player").notNull(),
  level: integer("level").notNull(),
  mode: text("mode").notNull(),
  nickname: text("nickname").notNull(),
  ticks: integer("ticks").notNull(),
  retries: integer("retries").notNull(),
  medal: text("medal").notNull(),
}, t => [
  primaryKey({ columns: [t.player, t.level, t.mode] }),
  index("scores_board").on(t.level, t.mode, t.ticks, t.retries),
]);
