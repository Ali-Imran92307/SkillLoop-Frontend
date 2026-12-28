import { useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/model";

export function TradeGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"checking" | "ready" | "verify" | "error">(
    "checking",
  );
  useEffect(() => {
    if (state !== "checking") return;
    const controller = new AbortController();
    api<{ verified: boolean }>("auth/status", undefined, controller.signal)
      .then(({ verified }) => setState(verified ? "ready" : "verify"))
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
  }, [state]);
  if (state === "checking")
    return <p role="status">Checking email verification…</p>;
  if (state === "error")
    return (
      <div role="alert">
        Couldn’t check email verification.{" "}
        <button
          className="btn btn-outline-primary"
          type="button"
          onClick={() => setState("checking")}
        >
          Try again
        </button>
      </div>
    );
  if (state === "verify")
    return (
      <div className="alert alert-info mb-0" role="status">
        <p className="mb-2">Verify your email before starting a trade.</p>
        <a className="btn btn-primary" href="/account">
          Verify email in Account settings
        </a>
      </div>
    );
  return children;
}
