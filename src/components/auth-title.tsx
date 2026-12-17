export function AuthTitle({ title, sub }: { title: string; sub: React.ReactNode }) {
  return (
    <>
      <h1 className="mb-2 text-[34px] leading-tight font-semibold">{title}</h1>
      <p className="mb-[30px] text-[15px] text-muted">{sub}</p>
    </>
  );
}
