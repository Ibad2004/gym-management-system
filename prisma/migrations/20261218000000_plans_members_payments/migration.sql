-- Member codes and receipt numbers come from sequences, never from counting rows.
CREATE SEQUENCE "member_code_seq";
CREATE SEQUENCE "receipt_no_seq";

CREATE FUNCTION next_member_code() RETURNS TEXT AS $$
DECLARE n BIGINT := nextval('member_code_seq');
BEGIN
  RETURN 'GYM-' || CASE WHEN n < 10000 THEN lpad(n::TEXT, 4, '0') ELSE n::TEXT END;
END $$ LANGUAGE plpgsql;

CREATE FUNCTION next_receipt_no() RETURNS TEXT AS $$
DECLARE n BIGINT := nextval('receipt_no_seq');
BEGIN
  RETURN 'R-' || CASE WHEN n < 1000000 THEN lpad(n::TEXT, 6, '0') ELSE n::TEXT END;
END $$ LANGUAGE plpgsql;

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER');

-- CreateTable
CREATE TABLE "plans" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "duration_days" INTEGER NOT NULL,
    "price_pkr" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "members" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "trainer_id" INTEGER,
    "member_code" TEXT NOT NULL DEFAULT next_member_code(),
    "emergency_contact" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "plan_id" INTEGER NOT NULL,
    "price_at_purchase" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" SERIAL NOT NULL,
    "membership_id" INTEGER NOT NULL,
    "recorded_by" INTEGER NOT NULL,
    "reverses_id" INTEGER,
    "amount_pkr" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "receipt_no" TEXT NOT NULL DEFAULT next_receipt_no(),
    "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "plans_name_key" ON "plans"("name");

-- CreateIndex
CREATE UNIQUE INDEX "members_user_id_key" ON "members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "members_member_code_key" ON "members"("member_code");

-- CreateIndex
CREATE INDEX "members_trainer_id_idx" ON "members"("trainer_id");

-- CreateIndex
CREATE INDEX "memberships_member_id_end_date_idx" ON "memberships"("member_id", "end_date");

-- CreateIndex
CREATE INDEX "memberships_plan_id_idx" ON "memberships"("plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_reverses_id_key" ON "payments"("reverses_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_receipt_no_key" ON "payments"("receipt_no");

-- CreateIndex
CREATE INDEX "payments_membership_id_idx" ON "payments"("membership_id");

-- AddForeignKey
ALTER TABLE "members" ADD CONSTRAINT "members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "members" ADD CONSTRAINT "members_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "memberships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_reverses_id_fkey" FOREIGN KEY ("reverses_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Tie the sequences to their columns.
ALTER SEQUENCE "member_code_seq" OWNED BY "members"."member_code";
ALTER SEQUENCE "receipt_no_seq" OWNED BY "payments"."receipt_no";

-- A member account always has a phone number; staff may have none.
ALTER TABLE "users" ADD CONSTRAINT "users_member_phone_required" CHECK ("role" <> 'Member' OR "phone" IS NOT NULL);

-- Whole rupees, never negative except on a reversing payment.
ALTER TABLE "plans" ADD CONSTRAINT "plans_values_check" CHECK ("duration_days" BETWEEN 1 AND 3650 AND "price_pkr" BETWEEN 0 AND 1000000);
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_dates_check" CHECK ("end_date" >= "start_date" AND "price_at_purchase" >= 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_sign_check" CHECK (("reverses_id" IS NULL AND "amount_pkr" >= 0) OR ("reverses_id" IS NOT NULL AND "amount_pkr" <= 0));
