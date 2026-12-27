-- CreateTable
CREATE TABLE "administrators" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "administrators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "administrator_sessions" (
    "id" UUID NOT NULL,
    "administrator_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "previous_token_hash" TEXT,
    "rotation" INTEGER NOT NULL,
    "rotated_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "administrator_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "administrators_email_key" ON "administrators"("email");

-- CreateIndex
CREATE UNIQUE INDEX "administrator_sessions_token_hash_key" ON "administrator_sessions"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "administrator_sessions_previous_token_hash_key" ON "administrator_sessions"("previous_token_hash");

-- CreateIndex
CREATE INDEX "administrator_sessions_administrator_id_idx" ON "administrator_sessions"("administrator_id");

-- AddForeignKey
ALTER TABLE "administrator_sessions" ADD CONSTRAINT "administrator_sessions_administrator_id_fkey" FOREIGN KEY ("administrator_id") REFERENCES "administrators"("id") ON DELETE CASCADE ON UPDATE CASCADE;
