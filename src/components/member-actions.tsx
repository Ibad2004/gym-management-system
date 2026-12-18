"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { assignTrainerAction, newOneTimePasswordAction, setMemberActiveAction } from "@/app/actions/members";
import { BackLink, Button, buttonClass, pillClass } from "./ui";
import { Toast } from "./toast";
import { ConfirmSubmit, deactivateQuestion } from "./confirm-dialog";

function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" disabled={pending} className="max-md:w-full">
      {pending ? "Saving…" : children}
    </Button>
  );
}

export function MemberActiveToggle({ memberId, isActive, name }: { memberId: number; isActive: boolean; name: string }) {
  const [state, action] = useActionState(setMemberActiveAction, undefined);
  return (
    <>
      <form
        action={action}
        className="flex items-center gap-3 max-md:flex-col max-md:items-stretch"
      >
        {state?.error && (
          <span className="text-sm text-bad-fg" role="alert">
            {state.error}
          </span>
        )}
        <input type="hidden" name="memberId" value={memberId} />
        <input type="hidden" name="active" value={isActive ? "false" : "true"} />
        {isActive ? (
          <ConfirmSubmit {...deactivateQuestion(name)} className="max-md:w-full">
            Deactivate
          </ConfirmSubmit>
        ) : (
          <Submit>Reactivate</Submit>
        )}
      </form>
      <Toast message={state?.message} at={state?.at} />
    </>
  );
}

function NewOneTimePassword({ memberId, name, onIssued }: { memberId: number; name: string; onIssued: (s: Issued) => void }) {
  const [state, action] = useActionState(async (prev: Awaited<ReturnType<typeof newOneTimePasswordAction>>, form: FormData) => {
    const next = await newOneTimePasswordAction(prev, form);
    if (next?.oneTimePassword) onIssued({ name: next.name, oneTimePassword: next.oneTimePassword });
    return next;
  }, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="memberId" value={memberId} />
      <ConfirmSubmit
        title="Make a new one-time password?"
        text={`The old password stops working and ${name} is logged out everywhere. The new password is shown once.`}
        confirmLabel="Make new password"
        confirmVariant="primary"
        className="max-md:w-full"
      >
        New one-time password
      </ConfirmSubmit>
      {state?.error && (
        <span className="mt-1 block text-sm text-bad-fg" role="alert">
          {state.error}
        </span>
      )}
    </form>
  );
}

type Issued = { name: string; oneTimePassword: string };

/**
 * Top of the member profile: the one-time password card (only right after it is made;
 * it is gone when the page changes), the back link and the member buttons.
 */
export function ProfileActions({
  memberId,
  name,
  isActive,
  hasEmail,
  dues,
}: {
  memberId: number;
  name: string;
  isActive: boolean;
  hasEmail: boolean;
  dues: number;
}) {
  const [issued, setIssued] = useState<Issued | null>(null);
  return (
    <>
      {issued && (
        <div className="mb-4 flex flex-col gap-3 rounded-[0.875rem] bg-ink p-5 md:flex-row md:items-center md:justify-between" role="status">
          <div className="min-w-0">
            <p className="text-[0.8125rem] text-side-text">New one-time password for {issued.name}</p>
            <p className="num mt-1 text-[2.125rem] leading-tight font-semibold tracking-[0.0625rem] break-all text-volt select-all">
              {issued.oneTimePassword}
            </p>
          </div>
          <p className="text-sm leading-relaxed text-side-text md:max-w-[26.25rem]">
            Shown once. The old password stops working, the member is logged out everywhere, and they must set their own
            password at the next login.
          </p>
        </div>
      )}
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <BackLink href="/members">Back to members</BackLink>
        </div>
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-start md:justify-end">
          <MemberActiveToggle memberId={memberId} isActive={isActive} name={name} />
          {!hasEmail && <NewOneTimePassword memberId={memberId} name={name} onIssued={setIssued} />}
          <Link href={`/members/${memberId}/edit`} className={buttonClass("ghost")}>
            Edit details
          </Link>
          {dues > 0 && (
            <Link href={`/members/${memberId}/pay`} className={buttonClass("ghost")}>
              Record payment
            </Link>
          )}
          <Link href={`/members/${memberId}/renew`} className={buttonClass("primary")}>
            Renew
          </Link>
        </div>
      </div>
    </>
  );
}

export function TrainerPicker({
  memberId,
  current,
  trainers,
}: {
  memberId: number;
  current: { id: number; name: string } | null;
  trainers: { id: number; name: string }[];
}) {
  const [state, action] = useActionState(assignTrainerAction, undefined);
  const [open, setOpen] = useState(false);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span>{current?.name ?? <span className="text-muted">None</span>}</span>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className={pillClass(false, "36") + " h-8 px-3 text-[0.8125rem]"}>
            Change trainer
          </button>
        )}
      </div>
      {open && (
        <form
          action={async (form) => {
            setOpen(false);
            action(form);
          }}
          className="mt-2 flex flex-wrap gap-1.5"
        >
          <input type="hidden" name="memberId" value={memberId} />
          {[{ id: 0, name: "None" }, ...trainers].map((t) => {
            const value = t.id === 0 ? "none" : String(t.id);
            const selected = (current?.id ?? 0) === t.id;
            return (
              <button key={value} type="submit" name="trainerId" value={value} className={pillClass(selected, "36")}>
                {t.name}
              </button>
            );
          })}
          <button type="button" onClick={() => setOpen(false)} className="h-9 px-2 text-sm text-muted underline underline-offset-4">
            Cancel
          </button>
        </form>
      )}
      {state?.error && (
        <p className="mt-1 text-[0.8125rem] text-bad-fg" role="alert">
          {state.error}
        </p>
      )}
      <Toast message={state?.message} at={state?.at} />
    </div>
  );
}
