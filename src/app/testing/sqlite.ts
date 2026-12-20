import { EntityUpgradeStatements } from '../db/upgrades/entity.upgrade.statements';

// Global from sql.js, loaded through the test `scripts` in angular.json
declare const initSqlJs: (config: { locateFile: () => string }) => Promise<any>;

/** The parts of SQLiteDBConnection the services use, backed by a real in-memory SQLite. */
export function createConnection(db: any): any {
  return {
    query: async (sql: string, values: unknown[] = []) => {
      const statement = db.prepare(sql);
      statement.bind(values);
      const rows = [];
      while (statement.step()) rows.push(statement.getAsObject());
      statement.free();
      return { values: rows };
    },
    run: async (sql: string, values: unknown[] = []) => db.run(sql, values),
    executeSet: async (set: { statement: string; values: unknown[] }[]) => {
      db.run('BEGIN');
      try {
        set.forEach(({ statement, values }) => db.run(statement, values));
        db.run('COMMIT');
      } catch (e) {
        db.run('ROLLBACK');
        throw e;
      }
    },
  };
}

/** In-memory database with every migration applied. */
export async function createTestDatabase(): Promise<any> {
  const SQL = await initSqlJs({ locateFile: () => '/assets/sql-wasm.wasm' });
  const db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON;');
  new EntityUpgradeStatements().userUpgrades.forEach(u => u.statements.forEach(s => db.run(s)));
  return db;
}
