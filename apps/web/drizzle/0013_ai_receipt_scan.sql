-- Các bảng này đã có trên DB nào từng chạy bản cũ "0010_ai_receipt_scan" (trước khi gộp với main).
-- Vì vậy mọi câu lệnh đều bỏ qua nếu bảng, chỉ mục hay khóa ngoại đã tồn tại.
CREATE TABLE IF NOT EXISTS "ai_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"provider" varchar(30) NOT NULL,
	"base_url" text,
	"model" varchar(200) NOT NULL,
	"encrypted_api_key" text,
	"api_key_updated_at" timestamp with time zone,
	"enabled" boolean DEFAULT true NOT NULL,
	"network_scope" varchar(10) DEFAULT 'PUBLIC' NOT NULL,
	"last_test_ok" boolean,
	"last_test_message" text,
	"last_test_at" timestamp with time zone,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_tasks" (
	"key" varchar(60) PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"primary_connection_id" uuid,
	"fallback_connection_id" uuid,
	"daily_limit_per_user" integer DEFAULT 20 NOT NULL,
	"extra_instructions" text,
	"updated_by_user_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_usage_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_key" varchar(60) NOT NULL,
	"user_id" uuid NOT NULL,
	"space_id" uuid,
	"connection_id" uuid,
	"connection_name" varchar(100) NOT NULL,
	"provider" varchar(30) NOT NULL,
	"model" varchar(200) NOT NULL,
	"ok" boolean NOT NULL,
	"error_message" varchar(300),
	"duration_ms" integer NOT NULL,
	"input_tokens" integer,
	"output_tokens" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "expense_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"uploaded_by_user_id" uuid NOT NULL,
	"document_type" varchar(100) NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"mime_type" varchar(120) NOT NULL,
	"bytes" numeric(15, 0) NOT NULL,
	"cloudinary_public_id" varchar(255) NOT NULL,
	"cloudinary_resource_type" varchar(20) NOT NULL,
	"cloudinary_format" varchar(40) NOT NULL,
	"cloudinary_version" numeric(15, 0) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_connections" ADD CONSTRAINT "ai_connections_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_tasks" ADD CONSTRAINT "ai_tasks_primary_connection_id_ai_connections_id_fk" FOREIGN KEY ("primary_connection_id") REFERENCES "public"."ai_connections"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_tasks" ADD CONSTRAINT "ai_tasks_fallback_connection_id_ai_connections_id_fk" FOREIGN KEY ("fallback_connection_id") REFERENCES "public"."ai_connections"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_tasks" ADD CONSTRAINT "ai_tasks_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_connection_id_ai_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."ai_connections"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "expense_documents" ADD CONSTRAINT "expense_documents_transaction_id_expense_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."expense_transactions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "expense_documents" ADD CONSTRAINT "expense_documents_uploaded_by_user_id_users_id_fk" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_usage_logs_task_user_created_index" ON "ai_usage_logs" USING btree ("task_key","user_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_usage_logs_created_index" ON "ai_usage_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "expense_documents_transaction_index" ON "expense_documents" USING btree ("transaction_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "expense_documents_cloudinary_public_id_unique" ON "expense_documents" USING btree ("cloudinary_public_id");