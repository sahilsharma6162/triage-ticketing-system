BEGIN;
LOCK TABLE tickets,reviews IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT FROM tickets WHERE subcategory IS NOT NULL)
    OR EXISTS (SELECT FROM reviews WHERE subcategory IS NOT NULL) THEN
    RAISE EXCEPTION 'Rollback blocked to preserve reviewer tags';
  END IF;
END $$;
ALTER TABLE reviews DROP COLUMN subcategory;
ALTER TABLE tickets DROP COLUMN subcategory;
DROP TABLE reviewer_tags;
COMMIT;
