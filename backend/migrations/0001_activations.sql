CREATE TABLE IF NOT EXISTS activated_installations (
  installation_id TEXT PRIMARY KEY NOT NULL,
  app_version TEXT NOT NULL,
  os TEXT NOT NULL,
  event_timestamp TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS activation_totals (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0)
);
INSERT INTO activation_totals (id, total)
VALUES (1, (SELECT count(*) FROM activated_installations))
ON CONFLICT(id) DO NOTHING;

-- SQLite executes this in the same transaction as the successful INSERT.
-- ON CONFLICT DO NOTHING never fires the trigger, including concurrent retries.
CREATE TRIGGER IF NOT EXISTS count_new_activation
AFTER INSERT ON activated_installations
BEGIN
  UPDATE activation_totals SET total = total + 1 WHERE id = 1;
END;
