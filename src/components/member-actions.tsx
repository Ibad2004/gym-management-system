"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { assignTrainerAction, setMemberActiveAction } from "@/app/actions/members";
import { Button, pillClass } from "./ui";
import { Toast } from "./toast";

function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" disabled={pending}>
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
        onSubmit={(e) => {
          if (isActive && !confirm(`Deactivate ${name}? Nothing is deleted; they cannot log in until reactivated.`)) {
            e.preventDefault();
          }
        }}
        className="flex items-center gap-3"
      >
        {state?.error && (
          <span className="text-sm text-bad-fg" role="alert">
            {state.error}
          </span>
        )}
        <input type="hidden" name="memberId" value={memberId} />
        <input type="hidden" name="active" value={isActive ? "false" : "true"} />
        <Submit>{isActive ? "Deactivate" : "Reactivate"}</Submit>
      </form>
      <Toast message={state?.message} at={state?.at} />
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
          <button type="button" onClick={() => setOpen(true)} className={pillClass(false, "36") + " h-8 px-3 text-[13px]"}>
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
        <p className="mt-1 text-[13px] text-bad-fg" role="alert">
          {state.error}
        </p>
      )}
      <Toast message={state?.message} at={state?.at} />
    </div>
  );
}
