import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import LoginForm from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center bg-[#f5f7fb] text-sm text-slate-500">
          Loading sign in...
        </main>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}

async function LoginPageContent() {
  const session = await auth();
  if (session?.user?.id) redirect("/");

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f7fb] px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
        <div className="grid size-12 place-items-center rounded-xl bg-emerald-700 text-sm font-bold text-white">
          CO
        </div>
        <p className="mt-7 text-sm font-semibold text-emerald-800">Consultancy Outfit</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Sign in to inventory
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Use your company account to access authorized inventory workspaces.
        </p>
        <LoginForm />
      </section>
    </main>
  );
}
