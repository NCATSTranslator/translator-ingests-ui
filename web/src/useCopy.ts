import { useState } from "react";

// How long a button says its text was copied
const COPIED_MESSAGE_MILLISECONDS = 2000;

/** Return a function that copies text to the clipboard, and whether it did so in the last two seconds. */
export function useCopy(text: string): { copy: () => void; copied: boolean } {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), COPIED_MESSAGE_MILLISECONDS);
    });
  };
  return { copy, copied };
}
