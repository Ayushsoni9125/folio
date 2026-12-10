"use client";

import { useState } from "react";
import Footer from "./components/Footer";
import Header from "./components/Header";
import Hero from "./components/Hero";
import LoadingState from "./components/LoadingState";
import SummaryResult from "./components/SummaryResult";
import UrlForm from "./components/UrlForm";

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function requestSummary(targetUrl, { refresh = false } = {}) {
    if (isLoading || isRefreshing) return;

    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
      setResult(null);
    }
    setError("");

    try {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: targetUrl, refresh }),
      });

      let data;
      try {
        data = await response.json();
      } catch {
        if (response.status === 504) {
          throw new Error("The server timed out while processing this webpage. Please try again.");
        }
        throw new Error(
          `Server returned an unexpected response (HTTP ${response.status}).`
        );
      }

      if (!response.ok || !data?.success) {
        const message =
          data?.error?.message ||
          "Unable to summarize this webpage right now. Please try again.";
        throw new Error(message);
      }

      setResult(data);
    } catch (err) {
      setError(
        err?.message ||
          "A network error occurred while connecting to the server. Please try again."
      );
      if (refresh) {
        setResult(null);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }

  function handleSubmit(submittedUrl) {
    requestSummary(submittedUrl, { refresh: false });
  }

  function handleRetry() {
    if (!url.trim()) return;
    requestSummary(url.trim(), { refresh: false });
  }

  function handleRefresh() {
    const target = result?.sourceUrl || url.trim();
    if (!target) return;
    requestSummary(target, { refresh: true });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-10 lg:py-20">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <Hero />
          </div>
          <div className="lg:col-span-7">
            <UrlForm
              url={url}
              onUrlChange={setUrl}
              onSubmit={handleSubmit}
              isLoading={isLoading}
            />
          </div>
        </div>

        {isLoading && <LoadingState />}

        {!isLoading && (result || error) && (
          <SummaryResult
            result={result}
            error={error}
            onRetry={handleRetry}
            onRefresh={handleRefresh}
            isRefreshing={isRefreshing}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}
