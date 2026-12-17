-- A mistake in a payment is corrected with a reversing entry, never by changing or deleting a row.
ALTER TABLE "payments" RENAME COLUMN "reverses_id" TO "reverses_payment_id";
ALTER INDEX "payments_reverses_id_key" RENAME TO "payments_reverses_payment_id_key";
ALTER TABLE "payments" DROP CONSTRAINT "payments_reverses_id_fkey";
ALTER TABLE "payments" ADD CONSTRAINT "payments_reverses_payment_id_fkey" FOREIGN KEY ("reverses_payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payments" ADD COLUMN "reason" TEXT;

-- A payment is above 0. Only a reversal is negative, and it must give a reason.
ALTER TABLE "payments" DROP CONSTRAINT "payments_sign_check";
ALTER TABLE "payments" ADD CONSTRAINT "payments_sign_check" CHECK (
  ("reverses_payment_id" IS NULL AND "amount_pkr" > 0)
  OR ("reverses_payment_id" IS NOT NULL AND "amount_pkr" < 0 AND length(btrim(coalesce("reason", ''))) > 0)
);

-- A reversal undoes exactly one original: same size, same membership, same method.
-- The unique index on reverses_payment_id already allows only one reversal per payment.
CREATE FUNCTION payments_check_reversal() RETURNS TRIGGER AS $$
DECLARE original payments%ROWTYPE;
BEGIN
  IF NEW.reverses_payment_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT * INTO original FROM payments WHERE id = NEW.reverses_payment_id;
  IF original.reverses_payment_id IS NOT NULL THEN
    RAISE EXCEPTION 'A reversal cannot be reversed.';
  END IF;
  IF NEW.amount_pkr <> -original.amount_pkr
     OR NEW.membership_id <> original.membership_id
     OR NEW.method <> original.method THEN
    RAISE EXCEPTION 'A reversal must match the original payment.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payments_check_reversal BEFORE INSERT ON payments
  FOR EACH ROW EXECUTE FUNCTION payments_check_reversal();

-- Payments are a ledger: rows are only ever added.
CREATE FUNCTION payments_no_change() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Payments cannot be changed or deleted. Record a reversal instead.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payments_no_change BEFORE UPDATE OR DELETE ON payments
  FOR EACH ROW EXECUTE FUNCTION payments_no_change();
