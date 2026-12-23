-- Store any number of tags for each story while preserving the legacy first-tag columns.
CREATE TABLE IF NOT EXISTS submission_tags (
  submission_id INTEGER NOT NULL,
  tag TEXT NOT NULL,
  tag_key TEXT NOT NULL,
  PRIMARY KEY (submission_id, tag_key)
);

CREATE INDEX IF NOT EXISTS idx_submission_tags_key ON submission_tags(tag_key);

INSERT OR IGNORE INTO submission_tags (submission_id, tag, tag_key)
SELECT id, tag, COALESCE(tag_key, LOWER(tag))
FROM submissions
WHERE tag IS NOT NULL AND TRIM(tag) <> '';
