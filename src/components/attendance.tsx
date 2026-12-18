import type { Entry } from "@/lib/checkin";
import { formatTime } from "@/lib/dates";
import { Avatar, StatusBadge, formatDateTime } from "./ui";

export function ResultChip({ result }: { result: "Entered" | "Refused" }) {
  return <StatusBadge tone={result === "Entered" ? "ok" : "bad"}>{result}</StatusBadge>;
}

/** "Recent entries": avatar, name, time and the result. */
export function EntryList({ entries }: { entries: Entry[] }) {
  if (entries.length === 0) return <p className="text-sm text-muted">No check-ins yet today.</p>;
  return (
    <ul className="divide-y divide-line-soft border-t border-line-soft">
      {entries.map((e) => (
        <li key={e.id} className="flex items-center gap-3 py-2.5">
          <Avatar name={e.name} size={34} />
          <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
          <span className="num text-[0.8125rem] text-muted">{formatTime(e.at)}</span>
          <ResultChip result={e.result} />
        </li>
      ))}
    </ul>
  );
}

/** A member's history: date and time, the reason for a refusal, and the result. */
export function VisitList({
  rows,
}: {
  rows: { id: number; checkedAt: Date; result: "Entered" | "Refused"; reason: string | null }[];
}) {
  if (rows.length === 0) return <p className="text-sm text-muted">No visits yet.</p>;
  return (
    <ul className="divide-y divide-line-soft border-t border-line-soft">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <p className="num text-[0.9375rem]">{formatDateTime(r.checkedAt)}</p>
            {r.reason && <p className="text-[0.8125rem] text-muted">{r.reason}</p>}
          </div>
          <ResultChip result={r.result} />
        </li>
      ))}
    </ul>
  );
}
