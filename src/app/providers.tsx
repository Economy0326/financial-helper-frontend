"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { apiFetch, mayHaveAccountData, resetClientAuthState } from "@/lib/api/client";
import type { SessionResponse } from "@/lib/api/types";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  const content = useRef<HTMLDivElement>(null);
  const notice = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const channelName = "financial-helper.session";
    const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel(channelName) : null;
    let current: AbortController | undefined;
    let replacing = false;

    function mask(hidden: boolean) {
      content.current?.toggleAttribute("data-session-covered", hidden);
      if (notice.current) notice.current.hidden = !hidden;
    }

    function conceal() {
      current?.abort();
      if (mayHaveAccountData()) mask(true);
    }

    async function verify() {
      if (replacing) return;
      conceal();
      const check = new AbortController();
      current = check;
      try {
        // A restore or peer notification requires a read started after the event.
        await apiFetch<SessionResponse>("/session", {
          skipCsrfBootstrap: true, cache: "no-store", signal: check.signal,
        });
        if (!check.signal.aborted && !replacing && !document.hidden) mask(false);
      } catch {
        // Keep private UI covered until the next successful check.
      }
    }

    function replaceOwner() {
      if (replacing) return;
      replacing = true;
      conceal();
      mask(true);
      resetClientAuthState();
      client.clear();
      // Also discard component state, callbacks and the Next client router cache.
      window.location.reload();
    }

    function notify() {
      if (channel) channel.postMessage("check");
      else {
        try {
          localStorage.setItem(channelName, "check");
          localStorage.removeItem(channelName);
        } catch { /* Focus and page restore also validate the session. */ }
      }
    }

    function loggedOut() {
      notify();
      replacing = true;
      conceal();
      resetClientAuthState();
      client.clear();
      window.location.replace("/");
    }

    function onStorage(event: StorageEvent) {
      if (event.key === channelName && event.newValue === "check") void verify();
    }

    function visibility() {
      if (document.hidden) conceal();
      else void verify();
    }

    function restored(event: PageTransitionEvent) {
      if (event.persisted) void verify();
    }

    function pointerFocus() { document.documentElement.dataset.focusInput = "pointer"; }
    function keyboardFocus(event: KeyboardEvent) {
      if (event.key === "Tab") delete document.documentElement.dataset.focusInput;
    }
    window.addEventListener("pointerdown", pointerFocus, true);
    window.addEventListener("keydown", keyboardFocus, true);
    if (channel) channel.onmessage = () => void verify();
    window.addEventListener("storage", onStorage);
    window.addEventListener("fh-session-check", verify);
    window.addEventListener("fh-owner-changed", replaceOwner);
    window.addEventListener("fh-login-observed", notify);
    window.addEventListener("fh-logout", loggedOut);
    window.addEventListener("focus", verify);
    window.addEventListener("online", verify);
    window.addEventListener("pageshow", restored);
    window.addEventListener("pagehide", conceal);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      current?.abort();
      window.removeEventListener("pointerdown", pointerFocus, true);
      window.removeEventListener("keydown", keyboardFocus, true);
      delete document.documentElement.dataset.focusInput;
      channel?.close();
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("fh-session-check", verify);
      window.removeEventListener("fh-owner-changed", replaceOwner);
      window.removeEventListener("fh-login-observed", notify);
      window.removeEventListener("fh-logout", loggedOut);
      window.removeEventListener("focus", verify);
      window.removeEventListener("online", verify);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("pagehide", conceal);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [client]);

  return <QueryClientProvider client={client}>
    <div ref={content}>{children}</div>
    <div ref={notice} hidden className="fixed bottom-4 left-1/2 z-50 w-max max-w-full -translate-x-1/2 rounded-control border bg-surface px-4 py-2">
      <p role="status">현재 로그인 상태를 확인하고 있어요.</p>
      <button type="button" className="mt-3 underline" onClick={() => window.dispatchEvent(new Event("fh-session-check"))}>다시 확인</button>
    </div>
  </QueryClientProvider>;
}
