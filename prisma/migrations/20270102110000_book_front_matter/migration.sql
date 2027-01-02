ALTER TABLE "BookProject"
  ADD COLUMN "preface" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "acknowledgements" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "copyrightNotice" TEXT NOT NULL DEFAULT '';
