"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
} from "lucide-react";

function getDisplayDomain(sourceUrl, siteName) {
  if (siteName) return siteName;
  try {
    return new URL(sourceUrl).hostname.replace(/^www\./i, "");
  } catch {
    return sourceUrl;
  }
}

export default function SummaryResult({
  result,
  error,
  onRetry,
  onRefresh,
  isRefreshing,
}) {
  const [copied, setCopied] = useState(false);

  if (error) {
    return (
      <section
        role="alert"
        className="mt-10 border border-[#D8B4AE] bg-[#FDF8F7] p-6 sm:p-7"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#A63A2B]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-[#141413]">
                Unable to summarize this webpage
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#57554E]">
                {error}
              </p>
            </div>
          </div>

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="self-start border border-[#DCD7CC] bg-white px-4 py-2 text-xs font-medium text-[#141413] transition-colors hover:bg-[#F7F5F0] sm:shrink-0"
            >
              Try again
            </button>
          )}
        </div>
      </section>
    );
  }

  if (!result) return null;

  const domain = getDisplayDomain(result.sourceUrl, result.siteName);

  async function handleCopy() {
    const lines = [
      result.title,
      `Source: ${result.sourceUrl}`,
      "",
      result.summary,
    ];

    if (Array.isArray(result.keyPoints) && result.keyPoints.length > 0) {
      lines.push("", "Key Takeaways:");
      for (const point of result.keyPoints) {
        lines.push(`• ${point}`);
      }
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article
      aria-live="polite"
      className="mt-10 border border-[#DCD7CC] bg-white p-6 sm:p-8 lg:p-10"
    >
      {/* Top editorial metadata strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCD7CC] pb-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#57554E]">
          <span className="font-medium text-[#141413]">{domain}</span>
          {result.topic && (
            <>
              <span aria-hidden="true" className="text-[#CFCAC0]">
                /
              </span>
              <span className="text-[#2D4A3E]">{result.topic}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-4">
          {result.cached && (
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#7A766D]">
              Retrieved from cache
            </span>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Re-fetch webpage and check for updates"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#57554E] transition-colors hover:text-[#141413] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </div>

      {/* Article Title & Source URL */}
      <header className="mt-6 border-b border-[#ECE8DF] pb-6">
        <h2 className="font-serif text-2xl font-normal leading-tight tracking-tight text-[#141413] sm:text-3xl lg:text-[34px]">
          {result.title}
        </h2>
        <a
          href={result.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex max-w-full items-center gap-1.5 font-mono text-xs text-[#7A766D] transition-colors hover:text-[#141413]"
        >
          <span className="truncate">{result.sourceUrl}</span>
          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
        </a>
      </header>

      {/* Two-column editorial digest layout on md+ */}
      <div className="mt-7 grid gap-8 md:grid-cols-12 md:gap-10">
        <div className="md:col-span-7">
          <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A766D]">
            Summary
          </h3>
          <p className="mt-3 text-[15px] leading-[1.8] text-[#22211F] sm:text-base">
            {result.summary}
          </p>
        </div>

        {Array.isArray(result.keyPoints) && result.keyPoints.length > 0 && (
          <div className="border-t border-[#ECE8DF] pt-6 md:col-span-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
            <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A766D]">
              Key Takeaways
            </h3>
            <ol className="mt-3 space-y-3.5">
              {result.keyPoints.map((point, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3 text-sm leading-relaxed text-[#22211F]"
                >
                  <span
                    className="mt-0.5 font-mono text-[11px] text-[#7A766D]"
                    aria-hidden="true"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="mt-8 flex flex-col gap-3 border-t border-[#DCD7CC] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 border border-[#DCD7CC] bg-[#FAF9F6] px-4 py-2 text-xs font-medium text-[#141413] transition-colors hover:bg-[#EFECE4] sm:justify-start"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#2D4A3E]" aria-hidden="true" />
              <span>Copied digest</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-[#57554E]" aria-hidden="true" />
              <span>Copy summary</span>
            </>
          )}
        </button>

        <a
          href={result.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 text-xs font-medium text-[#141413] underline decoration-[#CFCAC0] underline-offset-4 transition-colors hover:decoration-[#141413] sm:justify-end"
        >
          <span>Read original article</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}
