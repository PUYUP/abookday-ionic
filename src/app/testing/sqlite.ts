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

/** Apply the migrations after `from`, up to and including `to`. */
export function migrate(db: any, from: number, to = Infinity): void {
  new EntityUpgradeStatements().userUpgrades
    .filter(upgrade => upgrade.toVersion > from && upgrade.toVersion <= to)
    .forEach(upgrade => upgrade.statements.forEach(statement => db.run(statement)));
}

/** In-memory database with every migration applied, or only those up to a version. */
export async function createTestDatabase(version = Infinity): Promise<any> {
  const SQL = await initSqlJs({ locateFile: () => '/assets/sql-wasm.wasm' });
  const db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON;');
  migrate(db, 0, version);
  return db;
}
