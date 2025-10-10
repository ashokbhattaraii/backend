create type "public"."DocumentStatus" as enum ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED', 'DELETED');

create type "public"."UserRole" as enum ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');


  create table "public"."_prisma_migrations" (
    "id" character varying(36) not null,
    "checksum" character varying(64) not null,
    "finished_at" timestamp with time zone,
    "migration_name" character varying(255) not null,
    "logs" text,
    "rolled_back_at" timestamp with time zone,
    "started_at" timestamp with time zone not null default now(),
    "applied_steps_count" integer not null default 0
      );



  create table "public"."documents" (
    "id" text not null,
    "orgId" uuid not null,
    "fileName" character varying(500) not null,
    "driveFileId" character varying(255),
    "url" text not null,
    "status" "DocumentStatus" not null default 'PENDING'::"DocumentStatus",
    "createdAt" timestamp(3) without time zone not null default CURRENT_TIMESTAMP
      );



  create table "public"."org_settings" (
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



  create table "public"."organization_api_keys" (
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



  create table "public"."organizations" (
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



  create table "public"."query_history" (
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



  create table "public"."user_organization_roles" (
    "id" uuid not null,
    "userId" uuid not null,
    "orgId" uuid not null,
    "role" "UserRole" not null default 'VIEWER'::"UserRole",
    "invitedBy" uuid,
    "joinedAt" timestamp with time zone not null default CURRENT_TIMESTAMP,
    "isActive" boolean not null default true
      );


CREATE UNIQUE INDEX _prisma_migrations_pkey ON public._prisma_migrations USING btree (id);

CREATE INDEX "documents_driveFileId_idx" ON public.documents USING btree ("driveFileId");

CREATE INDEX "documents_orgId_status_idx" ON public.documents USING btree ("orgId", status);

CREATE UNIQUE INDEX documents_pkey ON public.documents USING btree (id);

CREATE UNIQUE INDEX "org_settings_orgId_key" ON public.org_settings USING btree ("orgId");

CREATE UNIQUE INDEX org_settings_pkey ON public.org_settings USING btree (id);

CREATE INDEX "organization_api_keys_keyHash_idx" ON public.organization_api_keys USING btree ("keyHash");

CREATE UNIQUE INDEX "organization_api_keys_keyHash_key" ON public.organization_api_keys USING btree ("keyHash");

CREATE INDEX "organization_api_keys_orgId_idx" ON public.organization_api_keys USING btree ("orgId");

CREATE UNIQUE INDEX organization_api_keys_pkey ON public.organization_api_keys USING btree (id);

CREATE UNIQUE INDEX organizations_pkey ON public.organizations USING btree (id);

CREATE UNIQUE INDEX organizations_slug_key ON public.organizations USING btree (slug);

CREATE INDEX "query_history_orgId_createdAt_idx" ON public.query_history USING btree ("orgId", "createdAt");

CREATE UNIQUE INDEX query_history_pkey ON public.query_history USING btree (id);

CREATE INDEX "query_history_userId_idx" ON public.query_history USING btree ("userId");

CREATE INDEX "user_organization_roles_orgId_role_idx" ON public.user_organization_roles USING btree ("orgId", role);

CREATE UNIQUE INDEX user_organization_roles_pkey ON public.user_organization_roles USING btree (id);

CREATE UNIQUE INDEX "user_organization_roles_userId_orgId_key" ON public.user_organization_roles USING btree ("userId", "orgId");

alter table "public"."_prisma_migrations" add constraint "_prisma_migrations_pkey" PRIMARY KEY using index "_prisma_migrations_pkey";

alter table "public"."documents" add constraint "documents_pkey" PRIMARY KEY using index "documents_pkey";

alter table "public"."org_settings" add constraint "org_settings_pkey" PRIMARY KEY using index "org_settings_pkey";

alter table "public"."organization_api_keys" add constraint "organization_api_keys_pkey" PRIMARY KEY using index "organization_api_keys_pkey";

alter table "public"."organizations" add constraint "organizations_pkey" PRIMARY KEY using index "organizations_pkey";

alter table "public"."query_history" add constraint "query_history_pkey" PRIMARY KEY using index "query_history_pkey";

alter table "public"."user_organization_roles" add constraint "user_organization_roles_pkey" PRIMARY KEY using index "user_organization_roles_pkey";

alter table "public"."documents" add constraint "documents_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE not valid;

alter table "public"."documents" validate constraint "documents_orgId_fkey";

alter table "public"."org_settings" add constraint "org_settings_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE not valid;

alter table "public"."org_settings" validate constraint "org_settings_orgId_fkey";

alter table "public"."organization_api_keys" add constraint "organization_api_keys_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE not valid;

alter table "public"."organization_api_keys" validate constraint "organization_api_keys_orgId_fkey";

alter table "public"."query_history" add constraint "query_history_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE not valid;

alter table "public"."query_history" validate constraint "query_history_orgId_fkey";

alter table "public"."user_organization_roles" add constraint "user_organization_roles_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES organizations(id) ON UPDATE CASCADE ON DELETE CASCADE not valid;

alter table "public"."user_organization_roles" validate constraint "user_organization_roles_orgId_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
   NEW.updated_at = NOW();
   RETURN NEW;
END;
$function$
;

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.org_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


