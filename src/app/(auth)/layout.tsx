import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 text-center">
          <Logo />
        </div>
        <div className="rounded-2xl border border-line bg-white p-7">{children}</div>
      </div>
    </main>
  );
}
