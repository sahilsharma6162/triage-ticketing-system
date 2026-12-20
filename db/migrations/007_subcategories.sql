CREATE TABLE IF NOT EXISTS reviewer_tags (
  category text NOT NULL,
  subcategory text NOT NULL,
  PRIMARY KEY (category, subcategory)
);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS subcategory text;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS subcategory text;
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='tickets'::regclass AND conname='ticket_tag') THEN
    ALTER TABLE tickets ADD CONSTRAINT ticket_tag FOREIGN KEY (category,subcategory)
      REFERENCES reviewer_tags(category,subcategory);
    ALTER TABLE tickets ADD CONSTRAINT ticket_tag_category CHECK (subcategory IS NULL OR category IS NOT NULL);
  END IF;
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='reviews'::regclass AND conname='review_tag') THEN
    ALTER TABLE reviews ADD CONSTRAINT review_tag FOREIGN KEY (corrected_category,subcategory)
      REFERENCES reviewer_tags(category,subcategory);
  END IF;
END $$;
