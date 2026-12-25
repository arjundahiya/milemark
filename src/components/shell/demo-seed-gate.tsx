"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ensureDemoData } from "@/lib/demo";
import { ErrorState } from "@/components/states/error-state";
import { LogoMark } from "./logo";

export function DemoSeedGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;
    ensureDemoData()
      .then(() => {
        if (!cancelled) setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="relative min-h-[60svh]">
      {children}
      {status !== "ready" && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-background">
          {status === "error" ? (
            <ErrorState
              title="Something went wrong"
              description="Milemark couldn't open your local database. Try reloading the page."
              onRetry={() => window.location.reload()}
            />
          ) : (
            <>
              <LogoMark className="h-14 w-14 animate-pulse-soft" />
              <p className="text-sm text-muted-foreground">
                Preparing your data…
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}