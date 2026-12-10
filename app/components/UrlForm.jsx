"use client";

import { useState } from "react";
import { ArrowUpRight, Loader2, X } from "lucide-react";

const SAMPLE_URLS = [
  { label: "Web Scraping (Wikipedia)", url: "https://en.wikipedia.org/wiki/Web_scraping" },
  { label: "How to Do Great Work", url: "https://paulgraham.com/greatwork.html" },
  { label: "Web Security (MDN)", url: "https://developer.mozilla.org/en-US/docs/Web/Security/Types_of_attacks" },
];

function validateClientUrl(value) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Please enter a webpage URL to summarize.";
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return "Please enter a valid URL starting with https:// or http://.";
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return "Only HTTP and HTTPS URLs are supported.";
  }

  return "";
}

export default function UrlForm({ url, onUrlChange, onSubmit, isLoading }) {
  const [validationError, setValidationError] = useState("");

  function handleChange(event) {
    const nextValue = event.target.value;
    onUrlChange(nextValue);
    if (validationError) {
      setValidationError("");
    }
  }

  function handleClear() {
    onUrlChange("");
    setValidationError("");
  }

  function handleSampleSelect(sampleUrl) {
    if (isLoading) return;
    onUrlChange(sampleUrl);
    setValidationError("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (isLoading) return;

    const error = validateClientUrl(url);
    if (error) {
      setValidationError(error);
      return;
    }

    setValidationError("");
    onSubmit(url.trim());
  }

  return (
    <div className="border border-[#DCD7CC] bg-white p-5 sm:p-7">
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex items-center justify-between">
          <label
            htmlFor="webpage-url"
            className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#57554E]"
          >
            Article URL
          </label>
          {url && !isLoading && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear URL"
              className="inline-flex items-center gap-1 text-xs text-[#7A766D] transition-colors hover:text-[#141413]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
          <input
            id="webpage-url"
            name="url"
            type="url"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            value={url}
            onChange={handleChange}
            disabled={isLoading}
            placeholder="https://example.com/articles/long-read"
            aria-invalid={Boolean(validationError)}
            aria-describedby={validationError ? "url-error" : "url-helper"}
            className={`min-h-[48px] w-full flex-1 border bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-xs text-[#141413] placeholder:text-[#9C978E] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:text-[13px] ${
              validationError
                ? "border-[#A63A2B]"
                : "border-[#DCD7CC] focus:border-[#141413]"
            }`}
          />

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 bg-[#141413] px-6 py-2.5 text-sm font-medium text-[#F7F5F0] transition-colors hover:bg-[#2E2D2A] disabled:cursor-not-allowed disabled:opacity-60 sm:shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Analyzing</span>
              </>
            ) : (
              <>
                <span>Summarize</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>

        {validationError ? (
          <p
            id="url-error"
            role="alert"
            className="mt-2.5 text-xs font-medium text-[#A63A2B]"
          >
            {validationError}
          </p>
        ) : (
          <p id="url-helper" className="mt-2.5 text-xs text-[#7A766D]">
            Accepts public HTTP/HTTPS HTML pages. Results are cached in memory for 24 hours.
          </p>
        )}
      </form>

      <div className="mt-5 border-t border-[#ECE8DF] pt-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7A766D]">
          Try an example
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
          {SAMPLE_URLS.map((sample) => (
            <button
              key={sample.url}
              type="button"
              disabled={isLoading}
              onClick={() => handleSampleSelect(sample.url)}
              className="text-left text-xs text-[#57554E] underline decoration-[#CFCAC0] underline-offset-4 transition-colors hover:text-[#141413] hover:decoration-[#141413] disabled:opacity-50"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
