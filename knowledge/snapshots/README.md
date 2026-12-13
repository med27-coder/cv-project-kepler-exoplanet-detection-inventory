# Snapshots: what each NASA table looked like when the map used it (OS-3)

`scripts/knowledge/fingerprint.py` writes these during the monthly data refresh, after the downloads:

- `YYYY-MM.json`: one record per table per refresh: the date it was read, its rows and columns, a SHA-256 of its
  content in a fixed order (sorted by its key), the fingerprint before it, and how many rows were added, removed or
  changed since, with up to 10 of each (schema: `../schema/snapshot.schema.json`, checked by `kb.py check`).
- `rows/<table>.tsv`: one short hash per row for the tables the map reads row by row, rewritten each refresh, so git's
  history of the file shows which rows changed in which month.

The first records come from the first monthly refresh after 12 December 2026: local copies of the tables can be
months old, so they are never used as the baseline.
