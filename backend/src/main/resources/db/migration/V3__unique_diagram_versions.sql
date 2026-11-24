-- V2 created only a non-unique index on (diagram_id, version_number), so historical data
-- may already contain duplicate snapshots for the same diagram and version.
-- Keep the newest row for each pair and delete the older ones before adding the constraint,
-- otherwise the UNIQUE index build would fail on existing databases.
WITH ranked_versions AS (
    SELECT id,
           ROW_NUMBER() OVER (
               PARTITION BY diagram_id, version_number
               ORDER BY created_at DESC, id DESC
           ) AS rn
    FROM diagram_versions
)
DELETE FROM diagram_versions
USING ranked_versions
WHERE diagram_versions.id = ranked_versions.id
  AND ranked_versions.rn > 1;

-- The database constraint is the final guarantee when concurrent writers record
-- the same diagram version; the application only avoids avoidable retries.
ALTER TABLE diagram_versions
    ADD CONSTRAINT uq_diagram_versions_diagram_version UNIQUE (diagram_id, version_number);
