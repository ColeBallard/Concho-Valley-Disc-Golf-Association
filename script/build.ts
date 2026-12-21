import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import { rm, readFile } from "fs/promises";
import { Pool } from "pg";

// server deps to bundle to reduce openat(2) syscalls
// which helps cold start times
const allowlist = [
  "@google/generative-ai",
  "axios",
  "cors",
  "date-fns",
  "drizzle-orm",
  "drizzle-zod",
  "express",
  "express-rate-limit",
  "express-session",
  "jsonwebtoken",
  "memorystore",
  "multer",
  "nanoid",
  "nodemailer",
  "openai",
  "passport",
  "passport-local",
  "pg",
  "stripe",
  "uuid",
  "ws",
  "xlsx",
  "zod",
  "zod-validation-error",
];

async function runPreDeployMigrations() {
  if (!process.env.DATABASE_URL) return;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    console.log("running pre-deploy migrations...");
    await pool.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT FROM information_schema.columns
          WHERE table_name = 'league_events' AND column_name = 'league_id'
        ) THEN
          ALTER TABLE "league_events" ADD COLUMN "league_id" integer;
        END IF;

        IF EXISTS (
          SELECT FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = 'league_series'
        ) THEN
          UPDATE "league_events" le
          SET league_id = ls.league_id
          FROM "league_series" ls
          WHERE le.series_id = ls.id AND le.league_id IS NULL;

          IF EXISTS (
            SELECT FROM pg_constraint
            WHERE conname = 'league_events_series_id_league_series_id_fk'
          ) THEN
            ALTER TABLE "league_events"
              DROP CONSTRAINT "league_events_series_id_league_series_id_fk";
          END IF;

          IF EXISTS (
            SELECT FROM information_schema.columns
            WHERE table_name = 'league_events' AND column_name = 'series_id'
          ) THEN
            ALTER TABLE "league_events" DROP COLUMN "series_id";
          END IF;

          DROP TABLE "league_series";
        END IF;

        IF NOT EXISTS (
          SELECT FROM pg_constraint
          WHERE conname = 'league_events_league_id_leagues_id_fk'
        ) THEN
          ALTER TABLE "league_events"
            ADD CONSTRAINT "league_events_league_id_leagues_id_fk"
            FOREIGN KEY ("league_id") REFERENCES "leagues"("id") ON DELETE CASCADE;
        END IF;

        IF NOT EXISTS (
          SELECT FROM information_schema.columns
          WHERE table_name = 'users' AND column_name = 'pdga_last_scraped'
        ) THEN
          ALTER TABLE "users" ADD COLUMN "pdga_last_scraped" timestamp;
        END IF;

        IF NOT EXISTS (
          SELECT FROM information_schema.columns
          WHERE table_name = 'league_events' AND column_name = 'is_team_event'
        ) THEN
          ALTER TABLE "league_events" ADD COLUMN "is_team_event" boolean DEFAULT false;
        END IF;

      END $$;

      CREATE TABLE IF NOT EXISTS "session" (
        "sid" varchar NOT NULL COLLATE "default",
        "sess" json NOT NULL,
        "expire" timestamp(6) NOT NULL
      ) WITH (OIDS=FALSE);

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT FROM pg_constraint
          WHERE conname = 'session_pkey'
        ) THEN
          ALTER TABLE "session" ADD CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE;
        END IF;
      END $$;

      CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");

      CREATE TABLE IF NOT EXISTS "shop_listings" (
        "id" serial PRIMARY KEY NOT NULL,
        "seller_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "title" text NOT NULL,
        "description" text NOT NULL,
        "price_cents" integer,
        "category" text NOT NULL,
        "condition" text,
        "status" text DEFAULT 'available' NOT NULL,
        "disc_brand" text,
        "disc_mold_plastic" text,
        "disc_weight_grams" integer,
        "image_url" text,
        "allow_pickup" boolean DEFAULT true NOT NULL,
        "pickup_location" text,
        "allow_shipping" boolean DEFAULT false NOT NULL,
        "shipping_cost_cents" integer,
        "accepts_offers" boolean DEFAULT true NOT NULL,
        "accepts_in_person" boolean DEFAULT true NOT NULL,
        "accepts_venmo" boolean DEFAULT false NOT NULL,
        "venmo_handle" text,
        "accepts_cash_app" boolean DEFAULT false NOT NULL,
        "cash_app_tag" text,
        "accepts_paypal" boolean DEFAULT false NOT NULL,
        "paypal_handle" text,
        "accepts_zelle" boolean DEFAULT false NOT NULL,
        "zelle_info" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );

      ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "allow_pickup" boolean DEFAULT true NOT NULL;
      ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "allow_shipping" boolean DEFAULT false NOT NULL;
      ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "shipping_cost_cents" integer;
      ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "accepts_offers" boolean DEFAULT true NOT NULL;
      ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "accepts_paypal" boolean DEFAULT false NOT NULL;
      ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "paypal_handle" text;
      ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "accepts_zelle" boolean DEFAULT false NOT NULL;
      ALTER TABLE "shop_listings" ADD COLUMN IF NOT EXISTS "zelle_info" text;
      ALTER TABLE "shop_listings" ALTER COLUMN "price_cents" DROP NOT NULL;
      ALTER TABLE "shop_listings" ALTER COLUMN "condition" DROP NOT NULL;

      CREATE TABLE IF NOT EXISTS "shop_requests" (
        "id" serial PRIMARY KEY NOT NULL,
        "listing_id" integer NOT NULL REFERENCES "shop_listings"("id") ON DELETE CASCADE,
        "buyer_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "buyer_name" text NOT NULL,
        "buyer_email" text NOT NULL,
        "buyer_phone" text,
        "request_type" text DEFAULT 'buy_now' NOT NULL,
        "offer_amount_cents" integer DEFAULT 0 NOT NULL,
        "shipping_cost_cents" integer DEFAULT 0 NOT NULL,
        "fulfillment_method" text DEFAULT 'pickup' NOT NULL,
        "shipping_name" text,
        "shipping_address" text,
        "payment_method" text NOT NULL,
        "message" text,
        "last_offer_by" text DEFAULT 'buyer' NOT NULL,
        "counter_note" text,
        "status" text DEFAULT 'pending' NOT NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );

      ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "request_type" text DEFAULT 'buy_now' NOT NULL;
      ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "offer_amount_cents" integer DEFAULT 0 NOT NULL;
      ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "shipping_cost_cents" integer DEFAULT 0 NOT NULL;
      ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "fulfillment_method" text DEFAULT 'pickup' NOT NULL;
      ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "shipping_name" text;
      ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "shipping_address" text;
      ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "last_offer_by" text DEFAULT 'buyer' NOT NULL;
      ALTER TABLE "shop_requests" ADD COLUMN IF NOT EXISTS "counter_note" text;

      CREATE TABLE IF NOT EXISTS "shop_request_messages" (
        "id" serial PRIMARY KEY NOT NULL,
        "request_id" integer NOT NULL REFERENCES "shop_requests"("id") ON DELETE CASCADE,
        "sender_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "body" text NOT NULL,
        "message_type" text DEFAULT 'chat' NOT NULL,
        "created_at" timestamp DEFAULT now()
      );
    `);
    console.log("pre-deploy migrations done");
  } catch (err) {
    console.error("pre-deploy migration failed:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

async function buildAll() {
  await runPreDeployMigrations();
  await rm("dist", { recursive: true, force: true });

  console.log("building client...");
  await viteBuild();

  console.log("building server...");
  const pkg = JSON.parse(await readFile("package.json", "utf-8"));
  const allDeps = [
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ];
  const externals = allDeps.filter((dep) => !allowlist.includes(dep));

  await esbuild({
    entryPoints: ["server/index.ts"],
    platform: "node",
    bundle: true,
    format: "cjs",
    outfile: "dist/index.cjs",
    define: {
      "process.env.NODE_ENV": '"production"',
    },
    minify: true,
    external: externals,
    logLevel: "info",
  });
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
