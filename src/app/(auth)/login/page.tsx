import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage(props: PageProps<"/login">) {
  const searchParams = await props.searchParams;
  const next = typeof searchParams.next === "string" ? searchParams.next : undefined;

  return (
    <main className="flex min-h-screen flex-col lg:flex-row">
      <section className="relative flex flex-1 flex-col justify-between bg-sidebar px-8 py-10 text-sidebar-foreground lg:px-16">
        <div className="flex items-center gap-3">
          <div className="leading-tight">
            <p className="font-semibold tracking-wide text-brand-gold-500">Haylay</p>
            <p className="text-xs text-sidebar-foreground/70">Inventory & sales</p>
          </div>
        </div>
        <div className="my-12 max-w-md">
          <h1 className="text-3xl font-semibold leading-tight text-white lg:text-4xl">
            Stock, sales and customers, in one place.
          </h1>
          <p className="mt-4 text-sidebar-foreground/75">
            Products, stock levels, quotations, invoices and payments, connected so the owner always sees the real picture.
          </p>
        </div>
        <p className="text-xs text-sidebar-foreground/50">Demo environment with fictional data.</p>
      </section>
      <section className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold">Sign in</h2>
          <p className="mt-1 text-sm text-muted-foreground">Use one of the demo accounts provided with this environment.</p>
          <div className="mt-8">
            <LoginForm next={next} />
          </div>
        </div>
      </section>
    </main>
  );
}
