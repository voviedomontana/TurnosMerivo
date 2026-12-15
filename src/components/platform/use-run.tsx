"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { PlatformResult } from "@/modules/platform/actions";

/** Runs a console action, shows its answer and reloads the lists. */
export function useRun() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<PlatformResult>();
  const run = (work: () => Promise<PlatformResult>, onSuccess?: () => void) =>
    startTransition(async () => {
      const value = await work();
      setResult(value);
      if (value.ok) {
        onSuccess?.();
        router.refresh();
      }
    });
  const feedback = result && (
    <p className={result.ok ? "form-ok" : "form-error"} role="status">
      {result.message}
    </p>
  );
  return { run, pending, feedback };
}
