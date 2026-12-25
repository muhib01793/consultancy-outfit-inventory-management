import Link from "next/link";

const reports = [
  { href: "/reports", label: "Inventory" },
  { href: "/reports/purchases", label: "Purchases" },
  { href: "/reports/damages", label: "Damages" },
];

export default function ReportNavigation({ activeHref }: { activeHref: string }) {
  return (
    <nav aria-label="Report types" className="flex flex-wrap gap-2">
      {reports.map((report) => (
        <Link
          aria-current={report.href === activeHref ? "page" : undefined}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            report.href === activeHref
              ? "bg-[var(--app-brand-strong)] text-white"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
          href={report.href}
          key={report.href}
        >
          {report.label}
        </Link>
      ))}
    </nav>
  );
}
