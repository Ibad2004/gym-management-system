"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { Button } from "./ui";

/**
 * A button inside a form that asks first: the form is sent only when the question in the
 * dialog is confirmed. Cancel, Esc or a click outside the card closes it and sends nothing.
 */
export function ConfirmSubmit({
  title,
  text,
  confirmLabel,
  confirmVariant,
  size = "md",
  className,
  children,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  confirmVariant: "danger" | "primary";
  size?: "sm" | "md";
  className?: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    trigger.current?.focus();
  }, []);

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant="ghost"
        size={size}
        disabled={pending}
        className={className}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {pending ? "Saving…" : children}
      </Button>
      {open && (
        <Dialog title={title} text={text} onClose={close}>
          <Button
            type="button"
            variant={confirmVariant}
            onClick={() => {
              const form = trigger.current?.form;
              // Focus goes back first: the button is disabled once the form is being sent.
              close();
              form?.requestSubmit();
            }}
          >
            {confirmLabel}
          </Button>
        </Dialog>
      )}
    </>
  );
}

function Dialog({
  title,
  text,
  onClose,
  children,
}: {
  title: string;
  text: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const card = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancel.current?.focus();
    const page = document.documentElement;
    const before = page.style.overflow;
    page.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !card.current) return;
      // Tab goes round the buttons of the dialog and never leaves it.
      e.preventDefault();
      const buttons = [...card.current.querySelectorAll("button")];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = at === -1 ? 0 : (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      page.style.overflow = before;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto overscroll-contain bg-[rgba(14,17,22,.5)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-[min(27.5rem,calc(100%-2rem))] rounded-[1rem] bg-white p-7 text-left shadow-[0_24px_60px_rgba(14,17,22,.28)]"
      >
        <h2 id={titleId} className="text-[1.25rem] font-semibold break-words">
          {title}
        </h2>
        <p className="mt-2 text-[0.9375rem] leading-[1.65] break-words text-muted">{text}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button ref={cancel} type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** The same question for deactivating a member or a staff account. */
export function deactivateQuestion(name: string) {
  return {
    title: `Deactivate ${name}?`,
    text: "Nothing is deleted. They cannot log in until you reactivate them, and they are logged out at once.",
    confirmLabel: "Deactivate",
    confirmVariant: "danger" as const,
  };
}
