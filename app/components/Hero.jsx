export default function Hero() {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#7A766D]">
        Editorial Reader
      </p>
      <h1 className="mt-3 font-serif text-4xl font-normal leading-[1.08] tracking-tight text-[#141413] sm:text-5xl lg:text-[54px]">
        Understand the web,{" "}
        <span className="italic text-[#4A4842]">one page at a time.</span>
      </h1>
      <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#57554E] sm:text-base">
        Distill long-form articles, essays, and documentation into clear,
        factual briefs—stripped of navigation, ads, and clutter.
      </p>

      <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-[#DCD7CC] pt-5 text-xs">
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7A766D]">
            Extraction
          </dt>
          <dd className="mt-1 font-medium text-[#141413]">Readability</dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7A766D]">
            Cache
          </dt>
          <dd className="mt-1 font-medium text-[#141413]">24h Memory</dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7A766D]">
            Access
          </dt>
          <dd className="mt-1 font-medium text-[#141413]">No Sign-in</dd>
        </div>
      </dl>
    </div>
  );
}
