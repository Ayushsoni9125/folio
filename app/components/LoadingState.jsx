import { Loader2 } from "lucide-react";

export default function LoadingState() {
  return (
    <section
      aria-live="polite"
      aria-busy="true"
      className="mt-10 border border-[#DCD7CC] bg-white p-6 sm:p-8"
    >
      <div className="flex items-center gap-3 border-b border-[#ECE8DF] pb-5">
        <Loader2
          className="h-4 w-4 shrink-0 animate-spin text-[#141413]"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-[#141413]">
          Reading and analyzing the webpage...
        </p>
      </div>

      <div className="mt-6 grid gap-8 md:grid-cols-12" aria-hidden="true">
        <div className="space-y-3 md:col-span-7">
          <div className="h-6 w-4/5 bg-[#EFECE4] animate-pulse" />
          <div className="h-3 w-1/2 bg-[#EFECE4] animate-pulse" />
          <div className="space-y-2.5 pt-4">
            <div className="h-3.5 w-full bg-[#EFECE4] animate-pulse" />
            <div className="h-3.5 w-full bg-[#EFECE4] animate-pulse" />
            <div className="h-3.5 w-5/6 bg-[#EFECE4] animate-pulse" />
          </div>
        </div>
        <div className="space-y-3 border-t border-[#ECE8DF] pt-5 md:col-span-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
          <div className="h-3 w-1/3 bg-[#EFECE4] animate-pulse" />
          <div className="h-3.5 w-full bg-[#EFECE4] animate-pulse" />
          <div className="h-3.5 w-11/12 bg-[#EFECE4] animate-pulse" />
          <div className="h-3.5 w-4/5 bg-[#EFECE4] animate-pulse" />
        </div>
      </div>
    </section>
  );
}
