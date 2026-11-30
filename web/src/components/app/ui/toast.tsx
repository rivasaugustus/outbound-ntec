'use client';

import toast from "react-hot-toast";
import { CircleCheck, Undo2 } from "lucide-react";

/** Success toast with "Desfazer" (prototype toast with undo); stays 6s. Plain messages: toast.success / toast.error. */
export function toastUndo(message: string, onUndo: () => void) {
  toast.custom(
    (t) => (
      <div role="status" className="flex items-center gap-2.5 rounded-card bg-raised py-2 pr-2 pl-3.5 text-[13.5px] text-heading shadow-pop">
        <CircleCheck className="size-4 text-ok" aria-hidden />
        <span>{message}</span>
        <button
          type="button"
          onClick={() => { onUndo(); toast.dismiss(t.id); }}
          className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-fg hover:bg-chip"
        >
          <Undo2 className="size-4" />Desfazer
        </button>
      </div>
    ),
    { duration: 6000 }
  );
}
