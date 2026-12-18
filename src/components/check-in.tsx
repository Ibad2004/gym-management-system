"use client";

import jsQR from "jsqr";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { checkInAction } from "@/app/actions/checkin";
import type { CheckInInput, CheckInResult } from "@/lib/checkin";
import { formatPkr } from "@/lib/money";
import { STATUS_TONE } from "@/lib/members/status";
import { Alert, Avatar, Button, Card, Field, Input, StatusBadge, buttonClass, cx } from "./ui";

const CORNERS = [
  "top-4 left-4 md:top-6 md:left-6 border-t-4 border-l-4 rounded-tl-lg",
  "top-4 right-4 md:top-6 md:right-6 border-t-4 border-r-4 rounded-tr-lg",
  "bottom-4 left-4 md:bottom-6 md:left-6 border-b-4 border-l-4 rounded-bl-lg",
  "right-4 bottom-4 md:right-6 md:bottom-6 border-b-4 border-r-4 rounded-br-lg",
];

/** Shows the camera when the browser allows it, and reports every QR code it sees. */
function CameraPanel({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<"asking" | "live" | "off">("asking");
  const latest = useRef(onCode);
  useEffect(() => {
    latest.current = onCode;
  }, [onCode]);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let left = false;
    const canvas = document.createElement("canvas");

    function read() {
      const v = video.current;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (v && context && v.videoWidth) {
        const scale = Math.min(1, 640 / v.videoWidth);
        canvas.width = Math.round(v.videoWidth * scale);
        canvas.height = Math.round(v.videoHeight * scale);
        context.drawImage(v, 0, 0, canvas.width, canvas.height);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(image.data, image.width, image.height, { inversionAttempts: "dontInvert" });
        if (found?.data) latest.current(found.data);
      }
      timer = setTimeout(read, 200);
    }

    function stop() {
      stream?.getTracks().forEach((t) => t.stop());
    }

    async function start() {
      try {
        // Missing on plain http (other than localhost) and on devices without a camera.
        if (!window.isSecureContext || !navigator.mediaDevices) throw new Error("no camera");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        // The page may have been left while the browser was still asking.
        if (left || !video.current) return stop();
        video.current.srcObject = stream;
        await video.current.play();
        setCamera("live");
        read();
      } catch {
        if (!left) setCamera("off");
      }
    }

    void start();
    return () => {
      left = true;
      clearTimeout(timer);
      stop();
    };
  }, []);

  return (
    <div className="relative grid h-[13.75rem] w-full place-items-center overflow-hidden rounded-[1rem] bg-ink md:h-[15.625rem]">
      <video
        ref={video}
        muted
        playsInline
        className={cx("absolute inset-0 h-full w-full object-cover", camera !== "live" && "invisible")}
      />
      {CORNERS.map((c) => (
        <span key={c} aria-hidden className={cx("absolute h-[2.625rem] w-[2.625rem] border-volt", c)} />
      ))}
      {camera !== "live" && (
        <div className="relative px-10 text-center">
          <p className="text-[1.0625rem] font-medium text-white">Point the camera at the QR code</p>
          <p className="mt-1.5 text-sm text-tab-muted">or type the member ID below</p>
          {camera === "off" && (
            <p className="mt-3 text-sm text-white" role="status">
              The camera is off. Type the member ID below.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Notice({ title, text, bad }: { title: string; text: string; bad?: boolean }) {
  return (
    <Card className={cx("flex min-h-[15.625rem] flex-col items-center justify-center text-center", bad && "!border-[#e6c7c2]")}>
      <h2 className="text-[1.375rem] font-semibold">{title}</h2>
      <p className="mt-2 max-w-sm text-[0.9375rem] text-muted">{text}</p>
    </Card>
  );
}

const REFUSED_TEXT = {
  expired: "The membership expired. The refusal is saved with the time and this reason.",
  deactivated: "This member was deactivated. The refusal is saved with the time and this reason.",
};

function ResultCard({ result, onNext }: { result: Extract<CheckInResult, { member: object }>; onNext: () => void }) {
  const { member, dues, refusal } = result;
  const accepted = result.kind === "accepted";
  const end =
    refusal === "deactivated"
      ? "deactivated"
      : member.endDate
        ? `${refusal ? "expired" : "ends"} ${member.endDate}`
        : "no membership";
  const action =
    refusal === "deactivated"
      ? { href: `/members/${member.id}`, label: "Open profile" }
      : refusal === "expired"
        ? { href: `/members/${member.id}/renew`, label: "Renew now" }
        : dues > 0
          ? { href: `/members/${member.id}/pay`, label: "Record payment" }
          : { href: `/members/${member.id}`, label: "View profile" };
  return (
    <Card flush className="overflow-hidden">
      <div
        className={cx(
          "band-flash flex flex-wrap items-center justify-between gap-3 px-5 py-4",
          accepted ? "bg-ok-bg text-ok-fg" : "bg-bad-bg text-bad-fg",
        )}
      >
        <h2 className="text-[1.875rem] leading-tight font-semibold">{accepted ? "Entry accepted" : "Entry refused"}</h2>
        <span className="num text-sm font-medium">{result.time} today</span>
      </div>
      <div className="p-5">
        <div className="flex items-center gap-4">
          <Avatar name={member.name} size={60} />
          <div className="min-w-0">
            <p className="text-[1.375rem] leading-tight font-medium break-words">{member.name}</p>
            <p className="mt-1 text-sm text-muted">{[member.code, member.planName, end].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <StatusBadge tone={STATUS_TONE[member.status]}>{member.status}</StatusBadge>
          {dues > 0 && refusal !== "deactivated" && <StatusBadge tone="warn">Dues {formatPkr(dues)}</StatusBadge>}
        </div>
        {refusal && <p className="mt-4 text-[0.9375rem] text-muted">{REFUSED_TEXT[refusal]}</p>}
        <div className="mt-5 flex flex-col gap-2.5 md:flex-row">
          <Link href={action.href} className={buttonClass("primary")}>
            {action.label}
          </Link>
          <Button type="button" variant="ghost" onClick={onNext}>
            Next member
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function CheckInDesk({ recent }: { recent: ReactNode }) {
  const [result, setResult] = useState<CheckInResult | null>(null);
  // Counts the answers, so each one is a new card that animates in.
  const [answer, setAnswer] = useState(0);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const [typed, setTyped] = useState("");
  const seen = useRef({ code: "", at: 0 });

  const send = useCallback((input: CheckInInput) => {
    setFailed(false);
    startTransition(async () => {
      try {
        const next = await checkInAction(input);
        setResult(next);
        setAnswer((n) => n + 1);
      } catch (e) {
        // A redirect (the session ended) must still reach the router.
        if (e instanceof Error && "digest" in e && String(e.digest).startsWith("NEXT_REDIRECT")) throw e;
        setResult(null);
        setFailed(true);
      }
    });
  }, []);

  // The same code is ignored until it has been out of the camera's view for 3 seconds,
  // so a code held there is sent once and its result stays on screen.
  const onCode = useCallback(
    (code: string) => {
      const now = Date.now();
      const stillThere = seen.current.code === code && now - seen.current.at < 3000;
      seen.current = { code, at: now };
      if (!stillThere) send({ kind: "token", code });
    },
    [send],
  );

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_1fr]">
      <div className="space-y-5 lg:col-start-1 lg:row-start-1">
        <CameraPanel onCode={onCode} />
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!typed.trim()) return;
              send({ kind: "memberId", code: typed });
              setTyped("");
            }}
          >
            <Field label="Member ID">
              <span className="flex gap-2.5">
                <span className="min-w-0 flex-1">
                  <Input
                    name="memberId"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    placeholder="GYM-0142"
                    autoComplete="off"
                    maxLength={64}
                  />
                </span>
                <Button type="submit" variant="primary" disabled={pending} className="w-[9.375rem] shrink-0 max-md:w-[7.5rem]">
                  {pending ? "Checking…" : "Check in"}
                </Button>
              </span>
            </Field>
          </form>
          {failed && <Alert tone="bad">The check-in did not go through. Try again.</Alert>}
        </Card>
      </div>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-live="polite">
        {!result ? (
          <div className="flex min-h-[15.625rem] flex-col items-center justify-center rounded-[0.875rem] border border-dashed border-line bg-white p-5 text-center">
            <h2 className="text-[1.375rem] font-semibold">Waiting for a scan</h2>
            <p className="mt-2 text-[0.9375rem] text-muted">The result shows here in under 2 seconds.</p>
          </div>
        ) : (
          <div key={answer} className="result-in">
            {result.kind === "unknown" ? (
              <Notice bad title="No member found" text="Check the ID and try again." />
            ) : result.kind === "duplicate" ? (
              <Notice
                title="Already checked in"
                text={`${result.name} entered a few minutes ago. A second scan within 10 minutes is ignored, nothing was saved.`}
              />
            ) : (
              <ResultCard result={result} onNext={() => setResult(null)} />
            )}
          </div>
        )}
      </div>

      <div className="lg:col-start-1 lg:row-start-2">{recent}</div>
    </div>
  );
}
