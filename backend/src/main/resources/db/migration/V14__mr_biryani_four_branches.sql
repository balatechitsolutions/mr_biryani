-- Configure the four physical Mr. Biryani shops in Bengaluru while preserving
-- existing MAIN branch history (tables, orders, bills, reservations, and staff).

UPDATE branches
SET name = 'BTM Layout',
    updated_at = now()
WHERE code = 'MAIN'
  AND restaurant_id = '10000000-0000-4000-8000-000000000001';

INSERT INTO branches (id, code, name, status, restaurant_id)
VALUES
    ('10000000-0000-4000-8000-000000000011', 'HSR_LAYOUT', 'HSR Layout', 'ACTIVE', '10000000-0000-4000-8000-000000000001'),
    ('10000000-0000-4000-8000-000000000012', 'HOSUR_ROAD', 'Hosur Road (SG Palya)', 'ACTIVE', '10000000-0000-4000-8000-000000000001'),
    ('10000000-0000-4000-8000-000000000013', 'MARATHAHALLI', 'Marathahalli', 'ACTIVE', '10000000-0000-4000-8000-000000000001')
ON CONFLICT (code) DO NOTHING;

-- Seed 4 starter dining tables for each newly created Mr. Biryani branch.
INSERT INTO dining_tables (id, branch_id, label, capacity, status, version)
SELECT
    ('20000000-0000-4000-8000-' || lpad(b_idx::text, 6, '0') || lpad(t_idx::text, 6, '0'))::uuid,
    b.id,
    t.label,
    t.capacity,
    'AVAILABLE',
    0
FROM (
    VALUES
        ('HSR_LAYOUT', 1),
        ('HOSUR_ROAD', 2),
        ('MARATHAHALLI', 3)
) AS target(code, b_idx)
JOIN branches b ON b.code = target.code
CROSS JOIN (
    VALUES
        (1, 'T-01', 2),
        (2, 'T-02', 4),
        (3, 'T-03', 4),
        (4, 'T-04', 6)
) AS t(t_idx, label, capacity)
ON CONFLICT (branch_id, label) DO NOTHING;
