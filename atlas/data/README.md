# Research snapshots

The app, production build and tests use public/data. Original bulk downloads are excluded. To regenerate the economic dataset, prepare these inputs in atlas/data/raw after checking their terms.

- GDP and context — gdppc.json, unpc.json, euro.json, imfpc.json, rates.json
- Earnings — monthly-usd.csv, ses.json, ilostat-ear-ehra-lcu.csv, usd.csv, sources.csv
- Exchange rates — ecb-eurofxref-daily.xml

The fetch command refreshes only the subset defined in scripts/data.mjs. It requires a prepared snapshot because the context modules load on startup. To propose a correction without these inputs, open an issue linking the source table and observation date.
