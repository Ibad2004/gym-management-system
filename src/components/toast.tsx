"use client";

import { useEffect, useState } from "react";

/** Shows a message once when a page opens after a redirect ("Changes saved."). */
export function SavedToast({ message }: { message: string }) {
  const [at] = useState(() => Date.now());
  return <Toast message={message} at={at} />;
}

/** A short message in the corner that fades after a few seconds. Pass a new `at` to show it again. */
export function Toast({ message, at }: { message?: string; at?: number }) {
  const [hiddenAt, setHiddenAt] = useState<number>();

  useEffect(() => {
    if (!at) return;
    const timer = setTimeout(() => setHiddenAt(at), 4000);
    return () => clearTimeout(timer);
  }, [at]);

  if (!message || !at || hiddenAt === at) return null;
  return (
    <div
      role="status"
      className="fixed right-6 bottom-6 z-50 max-md:right-4 max-md:bottom-[4.25rem] max-md:left-4 max-w-sm rounded-[0.625rem] bg-ink px-4 py-3 text-sm text-white shadow-lg"
    >
      {message}
    </div>
  );
}
