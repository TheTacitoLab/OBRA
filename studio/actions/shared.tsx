import { useToast } from "@sanity/ui/toast";
import { useCallback } from "react";
import { OperationError } from "@/lib/insights/sanity/operations";
import { ConflictError, PermissionError } from "@/lib/insights/sanity/store";

/** One readable message for any failed operation. */
export function useOperationErrors() {
  const toast = useToast();
  return useCallback(
    (error: unknown, fallback = "That did not work.") => {
      const title =
        error instanceof ConflictError
          ? "Someone changed this article meanwhile"
          : error instanceof PermissionError
            ? "Your role does not allow this"
            : error instanceof OperationError
              ? "Not done yet"
              : fallback;
      toast.push({ status: "error", title, description: (error as Error)?.message, closable: true, duration: 10000 });
    },
    [toast],
  );
}
