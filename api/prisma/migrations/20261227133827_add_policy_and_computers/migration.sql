-- CreateEnum
CREATE TYPE "platform" AS ENUM ('windows', 'macos', 'linux');

-- CreateEnum
CREATE TYPE "check_in_failure" AS ENUM ('write_failed', 'invalid_policy');

-- CreateTable
CREATE TABLE "policy_versions" (
    "version" INTEGER NOT NULL,
    "published_at" TIMESTAMPTZ(3) NOT NULL,
    "published_by" TEXT NOT NULL,
    "approved_connector_ids" TEXT[],

    CONSTRAINT "policy_versions_pkey" PRIMARY KEY ("version")
);

-- CreateTable
CREATE TABLE "policy_changes" (
    "version" INTEGER NOT NULL,
    "connector_id" TEXT NOT NULL,
    "connector_name" TEXT NOT NULL,
    "approved" BOOLEAN NOT NULL,

    CONSTRAINT "policy_changes_pkey" PRIMARY KEY ("version","connector_id")
);

-- CreateTable
CREATE TABLE "computers" (
    "id" UUID NOT NULL,
    "machine_id" TEXT NOT NULL,
    "credential_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "platform" "platform" NOT NULL,
    "agent_version" TEXT NOT NULL,
    "enrolled_at" TIMESTAMPTZ(3) NOT NULL,
    "last_check_in_at" TIMESTAMPTZ(3),
    "applied_version" INTEGER,
    "confirmed_at" TIMESTAMPTZ(3),
    "failure" "check_in_failure",
    "restored_at" TIMESTAMPTZ(3),
    "reported_restored_at" TIMESTAMPTZ(3),

    CONSTRAINT "computers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "policy_changes_connector_id_version_idx" ON "policy_changes"("connector_id", "version" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "computers_machine_id_key" ON "computers"("machine_id");

-- CreateIndex
CREATE UNIQUE INDEX "computers_credential_hash_key" ON "computers"("credential_hash");

-- AddForeignKey
ALTER TABLE "policy_changes" ADD CONSTRAINT "policy_changes_version_fkey" FOREIGN KEY ("version") REFERENCES "policy_versions"("version") ON DELETE RESTRICT ON UPDATE CASCADE;
