CREATE TABLE "push_subscriptions" (
  "id"         SERIAL PRIMARY KEY,
  "endpoint"   TEXT UNIQUE NOT NULL,
  "keys"       JSONB NOT NULL,
  "isAdmin"    BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
