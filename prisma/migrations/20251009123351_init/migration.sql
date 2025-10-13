DO $$
BEGIN
  IF to_regtype('public."DocumentStatus"') IS NULL THEN
    CREATE TYPE "public"."DocumentStatus" AS ENUM ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED', 'DELETED');
  END IF;
END$$;

DO $$
BEGIN
  IF to_regtype('public."UserRole"') IS NULL THEN
    CREATE TYPE "public"."UserRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');
  END IF;
END$$;


  CREATE TABLE IF NOT EXISTS "public"."_prisma_migrations" (
    "id" character varying(36) not null,
    "checksum" character varying(64) not null,
    "finished_at" timestamp with time zone,
    "migration_name" character varying(255) not null,
    "logs" text,
    "rolled_back_at" timestamp with time zone,
    "started_at" timestamp with time zone not null default now(),
    "applied_steps_count" integer not null default 0
      );



  CREATE TABLE IF NOT EXISTS "public"."documents" (
    "id" text not null,
    "orgId" uuid not null,
    "fileName" character varying(500) not null,
    "driveFileId" character varying(255),
    "url" text not null,
    "status" "DocumentStatus" not null default 'PENDING'::"DocumentStatus",
    "createdAt" timestamp(3) without time zone not null default CURRENT_TIMESTAMP
      );



  CREATE TABLE IF NOT EXISTS "public"."org_settings" (
    "id" uuid not null,
    "orgId" uuid not null,
    "embeddingModel" character varying(100) not null default 'nomic-embed-text:latest'::character varying,
    "llmModel" character varying(100) not null default 'llama3.1:latest'::character varying,
    "maxTokensPerQuery" integer not null default 4000,
    "temperature" real not null default 0.7,
    "createdAt" timestamp with time zone not null default CURRENT_TIMESTAMP,
    "updatedAt" timestamp with time zone not null,
    "systemPrompt" text not null default 'You are a helpful AI assistant that answers questions based on the provided context. Follow these guidelines:
1. Use only the information provided in the context below
2. If you cannot find relevant information in the context, say so clearly
3. Be concise but comprehensive in your answers
4. Cite specific parts of the context when possible
5. If the context is insufficient, explain what additional information would be helpful'::text,
    "url" text
      );



  CREATE TABLE IF NOT EXISTS "public"."organization_api_keys" (
    "id" uuid not null,
    "orgId" uuid not null,
    "name" character varying(255) not null,
    "keyHash" character varying(255) not null,
    "prefix" character varying(20) not null,
    "permissions" jsonb not null default '{"read": true, "write": false}'::jsonb,
    "isActive" boolean not null default true,
    "expiresAt" timestamp with time zone,
    "lastUsedAt" timestamp with time zone,
    "createdBy" uuid not null,
    "createdAt" timestamp with time zone not null default CURRENT_TIMESTAMP
      );



  CREATE TABLE IF NOT EXISTS "public"."organizations" (
    "id" uuid not null,
    "name" character varying(255) not null,
    "slug" character varying(100) not null,
    "description" text,
    "isActive" boolean not null default true,
    "isPersonal" boolean not null default false,
    "ownerId" uuid,
    "createdAt" timestamp with time zone not null default CURRENT_TIMESTAMP,
    "updatedAt" timestamp with time zone not null default CURRENT_TIMESTAMP
      );



  CREATE TABLE IF NOT EXISTS "public"."query_history" (
    "id" text not null,
    "orgId" uuid not null,
    "userId" uuid,
    "question" text not null,
    "answer" text not null,
    "confidence" real,
    "sourceDocuments" text[],
    "contextTokens" integer,
    "processingTimeMs" integer,
    "totalTokensUsed" integer,
    "cost" numeric(10,4),
    "userRating" smallint,
    "userFeedback" text,
    "ipAddress" inet,
    "userAgent" text,
    "apiKeyId" uuid,
    "createdAt" timestamp with time zone not null default CURRENT_TIMESTAMP
      );



  CREATE TABLE IF NOT EXISTS "public"."user_organization_roles" (
    "id" uuid not null,
    "userId" uuid not null,
    "orgId" uuid not null,
    "role" "UserRole" not null default 'VIEWER'::"UserRole",
    "invitedBy" uuid,
    "joinedAt" timestamp with time zone not null default CURRENT_TIMESTAMP,
    "isActive" boolean not null default true
      );



CREATE UNIQUE INDEX IF NOT EXISTS _prisma_migrations_pkey ON public._prisma_migrations USING btree (id);

CREATE INDEX IF NOT EXISTS "documents_driveFileId_idx" ON public.documents USING btree ("driveFileId");

CREATE INDEX IF NOT EXISTS "documents_orgId_status_idx" ON public.documents USING btree ("orgId", status);

CREATE UNIQUE INDEX IF NOT EXISTS documents_pkey ON public.documents USING btree (id);

CREATE UNIQUE INDEX IF NOT EXISTS "org_settings_orgId_key" ON public.org_settings USING btree ("orgId");

CREATE UNIQUE INDEX IF NOT EXISTS org_settings_pkey ON public.org_settings USING btree (id);

CREATE INDEX IF NOT EXISTS "organization_api_keys_keyHash_idx" ON public.organization_api_keys USING btree ("keyHash");

CREATE UNIQUE INDEX IF NOT EXISTS "organization_api_keys_keyHash_key" ON public.organization_api_keys USING btree ("keyHash");

CREATE INDEX IF NOT EXISTS "organization_api_keys_orgId_idx" ON public.organization_api_keys USING btree ("orgId");

CREATE UNIQUE INDEX IF NOT EXISTS organization_api_keys_pkey ON public.organization_api_keys USING btree (id);

CREATE UNIQUE INDEX IF NOT EXISTS organizations_pkey ON public.organizations USING btree (id);

CREATE UNIQUE INDEX IF NOT EXISTS organizations_slug_key ON public.organizations USING btree (slug);

CREATE INDEX IF NOT EXISTS "query_history_orgId_createdAt_idx" ON public.query_history USING btree ("orgId", "createdAt");

CREATE UNIQUE INDEX IF NOT EXISTS query_history_pkey ON public.query_history USING btree (id);

CREATE INDEX IF NOT EXISTS "query_history_userId_idx" ON public.query_history USING btree ("userId");

CREATE INDEX IF NOT EXISTS "user_organization_roles_orgId_role_idx" ON public.user_organization_roles USING btree ("orgId", role);

CREATE UNIQUE INDEX IF NOT EXISTS user_organization_roles_pkey ON public.user_organization_roles USING btree (id);

CREATE UNIQUE INDEX IF NOT EXISTS "user_organization_roles_userId_orgId_key" ON public.user_organization_roles USING btree ("userId", "orgId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = '_prisma_migrations_pkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."_prisma_migrations" ADD CONSTRAINT "_prisma_migrations_pkey" PRIMARY KEY USING INDEX "_prisma_migrations_pkey";
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'documents_pkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."documents" ADD CONSTRAINT "documents_pkey" PRIMARY KEY USING INDEX "documents_pkey";
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'org_settings_pkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."org_settings" ADD CONSTRAINT "org_settings_pkey" PRIMARY KEY USING INDEX "org_settings_pkey";
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'organization_api_keys_pkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."organization_api_keys" ADD CONSTRAINT "organization_api_keys_pkey" PRIMARY KEY USING INDEX "organization_api_keys_pkey";
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'organizations_pkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."organizations" ADD CONSTRAINT "organizations_pkey" PRIMARY KEY USING INDEX "organizations_pkey";
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'query_history_pkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."query_history" ADD CONSTRAINT "query_history_pkey" PRIMARY KEY USING INDEX "query_history_pkey";
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'user_organization_roles_pkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."user_organization_roles" ADD CONSTRAINT "user_organization_roles_pkey" PRIMARY KEY USING INDEX "user_organization_roles_pkey";
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_attribute a ON a.attrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'documents_orgId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."documents" ADD CONSTRAINT "documents_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;
    ALTER TABLE "public"."documents" VALIDATE CONSTRAINT "documents_orgId_fkey";
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'org_settings_orgId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."org_settings" ADD CONSTRAINT "org_settings_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;
    ALTER TABLE "public"."org_settings" VALIDATE CONSTRAINT "org_settings_orgId_fkey";
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'organization_api_keys_orgId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."organization_api_keys" ADD CONSTRAINT "organization_api_keys_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;
    ALTER TABLE "public"."organization_api_keys" VALIDATE CONSTRAINT "organization_api_keys_orgId_fkey";
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'query_history_orgId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."query_history" ADD CONSTRAINT "query_history_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;
    ALTER TABLE "public"."query_history" VALIDATE CONSTRAINT "query_history_orgId_fkey";
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.conname = 'user_organization_roles_orgId_fkey' AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."user_organization_roles" ADD CONSTRAINT "user_organization_roles_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;
    ALTER TABLE "public"."user_organization_roles" VALIDATE CONSTRAINT "user_organization_roles_orgId_fkey";
  END IF;
END$$;

SET check_function_bodies = off;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON p.pronamespace = n.oid WHERE p.proname = 'update_updated_at_column' AND n.nspname = 'public') THEN
    CREATE OR REPLACE FUNCTION public.update_updated_at_column()
     RETURNS trigger
     LANGUAGE plpgsql
    AS $function$
    BEGIN
       NEW.updated_at = NOW();
       RETURN NEW;
    END;
    $function$;
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t JOIN pg_class c ON t.tgrelid = c.oid JOIN pg_namespace n ON c.relnamespace = n.oid WHERE t.tgname = 'set_updated_at' AND n.nspname = 'public'
  ) THEN
    CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.org_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
END$$;


