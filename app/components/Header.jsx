import Link from "next/link";

export default function Header() {
  return (
    <header className="w-full border-b border-[#DCD7CC] bg-[#F7F5F0]">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-10">
        <Link
          href="/"
          className="group inline-flex items-baseline gap-3 text-[#141413]"
          aria-label="Folio home"
        >
          <span className="font-serif text-2xl font-medium tracking-tight text-[#141413] transition-opacity group-hover:opacity-75">
            Folio
          </span>
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.16em] text-[#7A766D] sm:inline">
            Web Digest
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7"
        >
          <a
            href="#how-it-works"
            className="text-xs font-medium uppercase tracking-[0.12em] text-[#57554E] transition-colors hover:text-[#141413]"
          >
            Method
          </a>
          <a
            href="#security-notes"
            className="text-xs font-medium uppercase tracking-[0.12em] text-[#57554E] transition-colors hover:text-[#141413]"
          >
            Privacy
          </a>
        </nav>
      </div>
    </header>
  );
}
