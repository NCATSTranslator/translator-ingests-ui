import { useEffect, useState } from "react";

/** Where a load started by useAsync is. */
export type AsyncState<T> =
  | { status: "loading" }
  | { status: "done"; value: T }
  | { status: "failed"; message: string };

/**
 * Run an async load when the component shows, and again whenever key changes.
 *
 * A load that a newer one replaced is cancelled through its signal, and its result is never shown, so a slow
 * answer for one folder cannot replace the folder the user moved to since.
 */
export function useAsync<T>(load: (signal: AbortSignal) => Promise<T>, key: string): AsyncState<T> {
  const [result, setResult] = useState<{ key: string; state: AsyncState<T> } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) {
          setResult({ key, state: { status: "done", value } });
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ key, state: { status: "failed", message: error instanceof Error ? error.message : String(error) } });
        }
      },
    );
    return () => controller.abort();
    // Only key decides what is loaded. load is a new function on every render, so it is not a dependency.
  }, [key]);

  return result?.key === key ? result.state : { status: "loading" };
}
