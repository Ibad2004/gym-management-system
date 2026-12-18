-- Each member gets a secret token for the QR code: 32 hex characters from a random UUID,
-- never derived from the member ID or phone. Existing members are filled in here.
ALTER TABLE "members" ADD COLUMN "qr_token" TEXT;
UPDATE "members" SET "qr_token" = replace(gen_random_uuid()::text, '-', '');
ALTER TABLE "members" ALTER COLUMN "qr_token" SET DEFAULT replace(gen_random_uuid()::text, '-', '');
ALTER TABLE "members" ALTER COLUMN "qr_token" SET NOT NULL;
ALTER TABLE "members" ADD CONSTRAINT "members_qr_token_check" CHECK ("qr_token" ~ '^[0-9a-f]{32}$');
CREATE UNIQUE INDEX "members_qr_token_key" ON "members"("qr_token");

CREATE TYPE "AttendanceResult" AS ENUM ('Entered', 'Refused');

CREATE TABLE "attendance" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "result" "AttendanceResult" NOT NULL,
    "reason" TEXT,

    CONSTRAINT "attendance_pkey" PRIMARY KEY ("id"),
    -- A refusal always says why; an entry never has a reason.
    CONSTRAINT "attendance_reason_check" CHECK (("result" = 'Refused') = ("reason" IS NOT NULL))
);

CREATE INDEX "attendance_member_id_checked_at_idx" ON "attendance"("member_id", "checked_at");
CREATE INDEX "attendance_checked_at_idx" ON "attendance"("checked_at");

ALTER TABLE "attendance" ADD CONSTRAINT "attendance_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Attendance is history: rows are only ever added.
CREATE FUNCTION attendance_no_change() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Attendance cannot be changed or deleted.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER attendance_no_change BEFORE UPDATE OR DELETE ON attendance
  FOR EACH ROW EXECUTE FUNCTION attendance_no_change();
