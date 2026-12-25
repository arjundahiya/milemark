"use client";

import { ErrorState } from "@/components/states/error-state";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <ErrorState
        title="Something went wrong"
        description="An unexpected error occurred. Your data is unaffected — you can try again."
        onRetry={reset}
      />
    </div>
  );
}