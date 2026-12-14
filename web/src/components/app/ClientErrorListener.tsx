'use client';

import { useEffect } from "react";
import { reportClientError } from "@/lib/report-client-error";

/** Reports errors that no boundary sees (event handlers, promises without catch). Renders nothing. */
export function ClientErrorListener() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportClientError(e.error ?? e.message, "window");
    const onRejection = (e: PromiseRejectionEvent) => reportClientError(e.reason, "promise");
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => { window.removeEventListener("error", onError); window.removeEventListener("unhandledrejection", onRejection); };
  }, []);
  return null;
}
