import type { SqliteMigration } from '../sqlite/sqlite-schema-write-floor'

const columns = ['tags_json', 'tag_sources_json', 'suppressed_tags_json', 'tag_keys_json'] as const
const alter = (column: (typeof columns)[number]): string =>
  `ALTER TABLE items ADD COLUMN ${column} TEXT NOT NULL DEFAULT '[]'`

// Preserve the shipped v9 schema and its write floor without using the retired metadata.
export const BOT_ITEMS_RETIRED_TAGS_STEP: SqliteMigration = {
  raisesWriteFloor: false,
  sql: columns.map(alter).join('; '),
  apply: (db) => {
    for (const column of columns) {
      if (!db.prepare("SELECT 1 FROM pragma_table_info('items') WHERE name = ?").get(column)) {
        db.exec(alter(column))
      }
    }
  }
}
