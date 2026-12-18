export function AuthTitle({ title, sub }: { title: string; sub: React.ReactNode }) {
  return (
    <>
      <h1 className="mb-2 text-[2.125rem] leading-tight font-semibold">{title}</h1>
      <p className="mb-[1.875rem] text-[0.9375rem] text-muted">{sub}</p>
    </>
  );
}
