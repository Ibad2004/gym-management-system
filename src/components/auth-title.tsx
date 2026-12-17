export function AuthTitle({ title, sub }: { title: string; sub: React.ReactNode }) {
  return (
    <>
      <h1 className="mb-1.5 text-[30px] leading-tight font-semibold">{title}</h1>
      <p className="mb-[26px] text-sm text-muted">{sub}</p>
    </>
  );
}
