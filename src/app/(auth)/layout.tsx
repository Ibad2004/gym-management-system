import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-[600px] shrink-0 flex-col justify-between bg-ink p-16 lg:flex">
        <Logo light />
        <div>
          <p className="font-display text-[54px] leading-[1.05] font-semibold text-white">
            Know who is in.
            <br />
            Know who owes.
          </p>
          <p className="mt-[22px] max-w-[400px] text-[17px] leading-[1.6] text-side-text">
            Members, payments and check-ins for the front desk, trainers and the owner.
          </p>
        </div>
        <p className="text-[13px] text-side-muted">No public sign-up. The gym creates every account.</p>
      </aside>
      <main className="flex flex-1 items-center justify-center bg-page px-5 py-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
