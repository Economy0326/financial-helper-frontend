"use client";

import { useEffect, useId, useRef } from "react";

export function ConfirmDialog({ title, description, confirmLabel, onCancel, onConfirm }: {
  title: string; description: string; confirmLabel: string; onCancel: () => void; onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
    onCancel={event => { event.preventDefault(); onCancel(); }}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[min(28rem,92vw)] overflow-y-auto rounded-card bg-surface p-6 text-foreground shadow-lg backdrop:bg-black/50">
    <h2 id={titleId} className="text-xl font-bold">{title}</h2>
    <p id={descriptionId} className="my-4">{description}</p>
    <div className="flex flex-wrap justify-end gap-3">
      <button autoFocus type="button" className="min-h-12 rounded-control border px-5" onClick={onCancel}>취소</button>
      <button type="button" className="min-h-12 rounded-control bg-primary px-5 font-bold text-white" onClick={onConfirm}>{confirmLabel}</button>
    </div>
  </dialog>;
}
