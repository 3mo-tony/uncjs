-- Tables for the auth feature (PostgreSQL). Run once:
--   psql "$DATABASE_URL" -f migrations/001-auth.sql

CREATE TABLE auth_users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  "emailVerifiedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL
);

-- Logins, email verifications and password resets
CREATE TABLE auth_tokens (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "userId" INTEGER NOT NULL REFERENCES auth_users (id) ON DELETE CASCADE,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL
);

CREATE INDEX auth_tokens_user_id ON auth_tokens ("userId");
