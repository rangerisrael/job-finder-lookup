import { useLayoutEffect, type RefObject } from "react";

/**
 * Closes a modal dialog when its page is left. Next.js keeps left pages hidden instead of removing
 * them, and a hidden modal would still block clicks on the page being shown.
 * In development React runs this once on mount too, so `onClose` must ignore a dialog that is open again.
 */
export function useCloseOnHide(ref: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const d = ref.current;
    return () => d?.close();
  }, [ref]);
}
