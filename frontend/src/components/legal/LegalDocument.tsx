import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

type LegalSection = {
  title: string;
  paragraphs?: string[];
  items?: string[];
  orderedItems?: string[];
};

export function LegalDocument({
  title,
  description,
  effectiveDate,
  sections,
}: {
  title: string;
  description: string;
  effectiveDate: string;
  sections: LegalSection[];
}) {
  return (
    <main className="min-h-screen bg-zinc-50/70">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-600 transition-colors hover:text-zinc-950"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to DevHire
        </Link>

        <article className="mt-6 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
          <header className="border-b border-zinc-100 px-6 py-8 sm:px-10 sm:py-10">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
                  DevHire Legal
                </p>
                <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
                  {title}
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600">
                  {description}
                </p>
                <p className="mt-3 text-xs font-medium text-zinc-400">
                  Effective: {effectiveDate}
                </p>
              </div>
            </div>
          </header>

          <div className="divide-y divide-zinc-100 px-6 sm:px-10">
            {sections.map((section) => (
              <section key={section.title} className="py-7 sm:py-8">
                <h2 className="text-lg font-bold text-zinc-950">{section.title}</h2>
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph} className="mt-3 text-sm leading-7 text-zinc-600">
                    {paragraph}
                  </p>
                ))}
                {section.items && (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-zinc-600">
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
                {section.orderedItems && (
                  <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-7 text-zinc-600">
                    {section.orderedItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ol>
                )}
              </section>
            ))}
          </div>

          <footer className="border-t border-zinc-100 bg-zinc-50/70 px-6 py-5 sm:px-10">
            <p className="text-xs leading-5 text-zinc-500">
              Questions or requests may be sent to{' '}
              <a
                href="mailto:samirkhatiwada68@gmail.com"
                className="font-semibold text-zinc-800 hover:text-zinc-950"
              >
                samirkhatiwada68@gmail.com
              </a>
              .
            </p>
          </footer>
        </article>
      </div>
    </main>
  );
}
