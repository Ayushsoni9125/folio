export default function Footer() {
  return (
    <footer className="mt-auto border-t border-[#DCD7CC] bg-[#F7F5F0]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-10">
        <div
          id="how-it-works"
          className="grid gap-8 border-b border-[#DCD7CC] pb-8 md:grid-cols-12"
        >
          <div className="md:col-span-6">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#141413]">
              Method
            </h2>
            <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#57554E]">
              Folio fetches public webpages on the server, isolates the primary
              article using Mozilla Readability, and generates a concise brief
              with Google Gemini. Results remain cached in memory for 24 hours.
            </p>
          </div>
          <div id="security-notes" className="md:col-span-6">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#141413]">
              Privacy &amp; Scope
            </h2>
            <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#57554E]">
              Only public HTTP and HTTPS HTML pages are supported. Private
              networks, loopback addresses, paywalled articles, and non-HTML
              resources are rejected. No accounts or databases are used.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-2 font-mono text-[11px] text-[#7A766D] sm:flex-row sm:items-center">
          <p>FOLIO — EDITORIAL WEB DIGEST</p>
          <p>NEXT.JS · READABILITY · GEMINI</p>
        </div>
      </div>
    </footer>
  );
}
