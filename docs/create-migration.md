### run this command:

# Why migration-data-source.ts?
Karena perlu dijalankan di CLI dan pastinya browser, DOM, dkk tidak exist. Sehingga menggunakan sqlite3 sebagai drivernya.

Tujuan kita hanya membuat file migrations nya saja sebab membuatnya manual meribetkan :)

```bash
TS_NODE_PROJECT=tsconfig.typeorm.json \
npx typeorm-ts-node-commonjs migration:generate \
-d ./src/db/migration-data-source.ts \
./src/db/migrations/AddBookTable
```

```bash
TS_NODE_PROJECT=tsconfig.typeorm.json \
npx typeorm-ts-node-commonjs migration:run \
-d ./src/db/migration-data-source.ts
```

```bash
TS_NODE_PROJECT=tsconfig.typeorm.json \
npx typeorm-ts-node-commonjs migration:revert \
-d ./src/db/migration-data-source.ts
```