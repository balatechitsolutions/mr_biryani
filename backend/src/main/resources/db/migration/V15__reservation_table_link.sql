-- Floor availability and reservation queries already use this optional table link.
ALTER TABLE reservations
    ADD COLUMN IF NOT EXISTS table_id UUID REFERENCES dining_tables (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS reservations_table_time_idx ON reservations (table_id, starts_at)
    WHERE table_id IS NOT NULL;
