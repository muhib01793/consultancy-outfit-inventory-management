export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-16 text-slate-900">
      <section className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
          Consultancy Outfit
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Inventory management, built for your branches.
        </h1>
        <p className="mt-4 max-w-2xl leading-7 text-slate-600">
          The project foundation is being established. Inventory, authentication,
          and branch workflows will become available as their implementation
          phases are completed.
        </p>
        <div className="mt-8 rounded-xl bg-slate-50 p-5">
          <p className="text-sm font-medium text-slate-900">
            Current project stage
          </p>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Architecture and data model documented; application and database
            setup are in progress.
          </p>
        </div>
      </section>
    </main>
  );
}
