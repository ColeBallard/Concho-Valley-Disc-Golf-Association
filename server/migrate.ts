import { Pool } from "pg";

async function runMigrations() {
  if (!process.env.DATABASE_URL) {
    console.log("[migrate] No DATABASE_URL, skipping migrations");
    return;
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    console.log("[migrate] Running pre-deployment migrations...");

    await pool.query(`
      DO $$ BEGIN

        -- Add league_id to league_events if it doesn't exist yet
        IF NOT EXISTS (
          SELECT FROM information_schema.columns
          WHERE table_name = 'league_events' AND column_name = 'league_id'
        ) THEN
          ALTER TABLE "league_events" ADD COLUMN "league_id" integer;
          RAISE NOTICE 'Added league_id column';
        END IF;

        -- If league_series still exists, backfill and clean up
        IF EXISTS (
          SELECT FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = 'league_series'
        ) THEN
          -- Backfill league_id from league_series
          UPDATE "league_events" le
          SET league_id = ls.league_id
          FROM "league_series" ls
          WHERE le.series_id = ls.id AND le.league_id IS NULL;

          RAISE NOTICE 'Backfilled league_id from league_series';

          -- Drop the old FK constraint BEFORE dropping the table
          IF EXISTS (
            SELECT FROM pg_constraint
            WHERE conname = 'league_events_series_id_league_series_id_fk'
          ) THEN
            ALTER TABLE "league_events"
              DROP CONSTRAINT "league_events_series_id_league_series_id_fk";
            RAISE NOTICE 'Dropped series FK constraint';
          END IF;

          -- Drop series_id column
          IF EXISTS (
            SELECT FROM information_schema.columns
            WHERE table_name = 'league_events' AND column_name = 'series_id'
          ) THEN
            ALTER TABLE "league_events" DROP COLUMN "series_id";
            RAISE NOTICE 'Dropped series_id column';
          END IF;

          -- Now safe to drop league_series
          DROP TABLE "league_series";
          RAISE NOTICE 'Dropped league_series table';
        END IF;

        -- Add league_id FK to leagues if not already present
        IF NOT EXISTS (
          SELECT FROM pg_constraint
          WHERE conname = 'league_events_league_id_leagues_id_fk'
        ) THEN
          ALTER TABLE "league_events"
            ADD CONSTRAINT "league_events_league_id_leagues_id_fk"
            FOREIGN KEY ("league_id") REFERENCES "leagues"("id") ON DELETE CASCADE;
          RAISE NOTICE 'Added league_id FK constraint';
        END IF;

        -- Add is_team_event column if it doesn't exist
        IF NOT EXISTS (
          SELECT FROM information_schema.columns
          WHERE table_name = 'league_events' AND column_name = 'is_team_event'
        ) THEN
          ALTER TABLE "league_events" ADD COLUMN "is_team_event" boolean DEFAULT false;
          RAISE NOTICE 'Added is_team_event column';
        END IF;

        -- Relax marketplace listing price/condition so they can be omitted
        IF EXISTS (
          SELECT FROM information_schema.columns
          WHERE table_name = 'shop_listings' AND column_name = 'price_cents' AND is_nullable = 'NO'
        ) THEN
          ALTER TABLE "shop_listings" ALTER COLUMN "price_cents" DROP NOT NULL;
          RAISE NOTICE 'Dropped NOT NULL on shop_listings.price_cents';
        END IF;

        IF EXISTS (
          SELECT FROM information_schema.columns
          WHERE table_name = 'shop_listings' AND column_name = 'condition' AND is_nullable = 'NO'
        ) THEN
          ALTER TABLE "shop_listings" ALTER COLUMN "condition" DROP NOT NULL;
          RAISE NOTICE 'Dropped NOT NULL on shop_listings.condition';
        END IF;

      END $$;
    `);

    await pool.query(`ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "apparel_size" text`);
    await pool.query(`ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "apparel_material" text`);
    await pool.query(`ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "inventory_source" text`);
    await pool.query(`ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "selected_size" text`);
    await pool.query(`ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "selected_material" text`);

    console.log("[migrate] Migrations completed successfully");
  } catch (err) {
    console.error("[migrate] Migration failed:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigrations();
