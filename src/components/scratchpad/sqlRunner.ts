export type SqlQueryTable = {
  columns: string[]
  values: Array<Array<string | number | null | Uint8Array>>
}

export type SqlExecResult = {
  ok: boolean
  durationMs: number
  tables: SqlQueryTable[]
  message: string
  error?: string
  schemaTables: string[]
}

type SqlJsDatabase = {
  run: (sql: string) => void
  exec: (sql: string) => SqlQueryTable[]
  close: () => void
}

type SqlJsModule = {
  Database: new () => SqlJsDatabase
}

const SQL_JS_CDN = 'https://cdn.jsdelivr.net/npm/sql.js@1.12.0/dist/'

let sqlModulePromise: Promise<SqlJsModule> | null = null
let activeDb: SqlJsDatabase | null = null

const SEED_SQL = `
CREATE TABLE IF NOT EXISTS departments (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS learners (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  department_id INTEGER,
  score INTEGER,
  FOREIGN KEY (department_id) REFERENCES departments(id)
);
INSERT OR IGNORE INTO departments (id, name) VALUES
  (1, 'Cybersecurity'),
  (2, 'Software Dev'),
  (3, 'Data Analytics');
INSERT OR IGNORE INTO learners (id, name, department_id, score) VALUES
  (1, 'Asha', 1, 92),
  (2, 'Rohan', 2, 85),
  (3, 'Meera', 3, 88),
  (4, 'Vikram', 1, 79),
  (5, 'Ananya', 2, 95);
`

function loadSqlJsModule(): Promise<SqlJsModule> {
  if (sqlModulePromise) return sqlModulePromise
  sqlModulePromise = new Promise<SqlJsModule>((resolve, reject) => {
    const w = window as unknown as {
      initSqlJs?: (opts: { locateFile: (file: string) => string }) => Promise<SqlJsModule>
    }
    const init = () => {
      if (!w.initSqlJs) {
        sqlModulePromise = null
        reject(new Error('sql.js loader did not expose initSqlJs().'))
        return
      }
      w.initSqlJs({ locateFile: (file: string) => `${SQL_JS_CDN}${file}` })
        .then(resolve)
        .catch(err => {
          sqlModulePromise = null
          reject(err)
        })
    }
    if (w.initSqlJs) {
      init()
      return
    }
    const script = document.createElement('script')
    script.src = `${SQL_JS_CDN}sql-wasm.js`
    script.async = true
    script.onload = init
    script.onerror = () => {
      sqlModulePromise = null
      reject(new Error('Could not download SQLite WASM runtime (sql.js) from CDN.'))
    }
    document.head.appendChild(script)
  })
  return sqlModulePromise
}

async function getDatabase(): Promise<SqlJsDatabase> {
  if (activeDb) return activeDb
  const SQL = await loadSqlJsModule()
  const db = new SQL.Database()
  db.run(SEED_SQL)
  activeDb = db
  return db
}

function listTables(db: SqlJsDatabase): string[] {
  try {
    const res = db.exec(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;",
    )
    if (!res.length) return []
    return res[0].values.map(row => String(row[0]))
  } catch {
    return []
  }
}

export async function executeSqlQuery(query: string): Promise<SqlExecResult> {
  const start = performance.now()
  if (!query.trim()) {
    return {
      ok: false,
      durationMs: 0,
      tables: [],
      message: '',
      error: 'SQLError: Query editor is empty.',
      schemaTables: [],
    }
  }
  try {
    const db = await getDatabase()
    const tables = db.exec(query)
    const durationMs = Math.max(1, Math.round(performance.now() - start))
    const schemaTables = listTables(db)
    const rowCount = tables.reduce((acc, t) => acc + t.values.length, 0)
    return {
      ok: true,
      durationMs,
      tables,
      message:
        tables.length > 0
          ? `SQLite (WASM): Returned ${rowCount} row(s) across ${tables.length} result set(s) in ${durationMs} ms.`
          : `SQLite (WASM): Statement executed successfully in ${durationMs} ms.`,
      schemaTables,
    }
  } catch (err) {
    const durationMs = Math.max(1, Math.round(performance.now() - start))
    const schemaTables = activeDb ? listTables(activeDb) : []
    return {
      ok: false,
      durationMs,
      tables: [],
      message: '',
      error: `SQLError: ${err instanceof Error ? err.message : String(err)}`,
      schemaTables,
    }
  }
}

export async function resetSqlDatabase(): Promise<string[]> {
  if (activeDb) {
    try {
      activeDb.close()
    } catch {
      // ignore
    }
    activeDb = null
  }
  const db = await getDatabase()
  return listTables(db)
}
