CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TYPE "public"."event_status" AS ENUM('draft', 'planned', 'confirmed', 'done', 'processing', 'selection_pending', 'retouching', 'delivery_pending', 'delivered', 'archived', 'cancelled');--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"studio_id" uuid NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text,
	"email" text,
	"phone" text,
	"phone_digits" text GENERATED ALWAYS AS (nullif(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), '')) STORED,
	"address" text,
	"city" text,
	"country" text,
	"notes" text,
	"created_by_id" uuid,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clients_id_studio_key" UNIQUE("id","studio_id"),
	CONSTRAINT "clients_email_normalized" CHECK ("clients"."email" IS NULL OR "clients"."email" = lower(btrim("clients"."email"))),
	CONSTRAINT "clients_country_iso" CHECK ("clients"."country" IS NULL OR "clients"."country" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
CREATE TABLE "event_clients" (
	"event_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"studio_id" uuid NOT NULL,
	"role" text,
	"position" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_clients_pkey" PRIMARY KEY("event_id","client_id")
);
--> statement-breakpoint
CREATE TABLE "event_finances" (
	"event_id" uuid PRIMARY KEY NOT NULL,
	"currency" text NOT NULL,
	"budget_minor" bigint,
	"amount_minor" bigint,
	"deposit_minor" bigint,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_finances_currency_iso" CHECK ("event_finances"."currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "event_finances_positive" CHECK (coalesce("event_finances"."budget_minor", 0) >= 0 AND coalesce("event_finances"."amount_minor", 0) >= 0 AND coalesce("event_finances"."deposit_minor", 0) >= 0)
);
--> statement-breakpoint
CREATE TABLE "event_members" (
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_members_pkey" PRIMARY KEY("event_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"studio_id" uuid NOT NULL,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"custom_type" text,
	"description" text,
	"event_date" date NOT NULL,
	"start_time" time,
	"location_name" text,
	"address" text,
	"internal_notes" text,
	"status" "event_status" DEFAULT 'planned' NOT NULL,
	"created_by_id" uuid,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_id_studio_key" UNIQUE("id","studio_id")
);
--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_studio_id_studios_id_fk" FOREIGN KEY ("studio_id") REFERENCES "public"."studios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_clients" ADD CONSTRAINT "event_clients_event_fk" FOREIGN KEY ("event_id","studio_id") REFERENCES "public"."events"("id","studio_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_clients" ADD CONSTRAINT "event_clients_client_fk" FOREIGN KEY ("client_id","studio_id") REFERENCES "public"."clients"("id","studio_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_finances" ADD CONSTRAINT "event_finances_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_members" ADD CONSTRAINT "event_members_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_members" ADD CONSTRAINT "event_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_studio_id_studios_id_fk" FOREIGN KEY ("studio_id") REFERENCES "public"."studios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clients_studio_name_idx" ON "clients" USING btree ("studio_id","last_name","first_name") WHERE "clients"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "clients_studio_email_idx" ON "clients" USING btree ("studio_id","email") WHERE "clients"."email" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "clients_studio_phone_idx" ON "clients" USING btree ("studio_id","phone_digits") WHERE "clients"."phone_digits" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "clients_search_trgm_idx" ON "clients" USING gin ((lower("first_name" || ' ' || coalesce("last_name", '') || ' ' || coalesce("email", '') || ' ' || coalesce("phone", ''))) gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "event_clients_client_idx" ON "event_clients" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "event_members_user_idx" ON "event_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "events_studio_date_idx" ON "events" USING btree ("studio_id","event_date" DESC NULLS LAST,"id") WHERE "events"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "events_studio_status_idx" ON "events" USING btree ("studio_id","status") WHERE "events"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "events_title_trgm_idx" ON "events" USING gin (lower("title") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id","created_at" DESC NULLS LAST);