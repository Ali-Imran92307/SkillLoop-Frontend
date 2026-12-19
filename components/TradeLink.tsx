"use client";
import { useEffect, useState } from "react";
import { Handshake } from "lucide-react";
import { api } from "../lib/model";
export function TradeLink() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    const refresh = () =>
      api<{ unread: number }>("notifications/unread", undefined, c.signal)
        .then((x) => setCount(x.unread))
        .catch(() => {});
    refresh();
    const live = new EventSource("/api/live");
    live.onmessage = (e) => {
      const { kind, data } = JSON.parse(e.data);
      if (kind === "unread") setCount(data.unread);
      if (kind === "expired") {
        live.close();
        window.dispatchEvent(new Event("session-expired"));
      }
    };
    const timer = setInterval(refresh, 60000);
    return () => {
      clearInterval(timer);
      c.abort();
      live.close();
    };
  }, []);
  return (
    <a
      href="/trades"
      className="d-flex align-items-center gap-1 link-primary text-decoration-none fw-semibold"
    >
      <Handshake size={18} />
      Trades
      {count > 0 && (
        <span className="badge text-bg-primary rounded-pill">{count}</span>
      )}
    </a>
  );
}
