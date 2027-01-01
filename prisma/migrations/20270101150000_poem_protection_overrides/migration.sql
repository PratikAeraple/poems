-- Each poem may inherit site defaults or store a validated set of browser deterrence overrides.
ALTER TABLE "Poem" ADD COLUMN "protectionOverride" JSONB;
