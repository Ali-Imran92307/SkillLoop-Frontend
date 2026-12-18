import { useEffect, useRef, useState, FormEvent } from "react";
import { X } from "lucide-react";
import { api, Match } from "../lib/model";
export function Dialog({
  match,
  demo,
  close,
  done,
}: {
  match?: Match;
  demo: boolean;
  close: () => void;
  done: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      if (match) {
        if (!match.proposal) throw Error("Proposal unavailable");
        if (!demo)
          await api("trades", { ...match.proposal, note: fields.note });
      } else await api("login", fields);
      done();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form className="modal-content gap-3" onSubmit={submit}>
        <div className="d-flex justify-content-between">
          <h2 id="dialog-title">
            {match ? "Review proposal" : "Sign in to SkillLoop"}
          </h2>
          <button
            className="btn"
            type="button"
            disabled={busy}
            aria-label="Close"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {match ? (
          <>
            <div>
              You offer <strong>{match.bestOfferTitle}</strong> toward this
              member’s matching request. Their featured skill is{" "}
              <strong>{match.listingTitle}</strong>.
            </div>
            <label>
              Message (optional)
              <textarea
                name="note"
                className="form-control"
                rows={3}
                maxLength={1000}
              />
            </label>
            {demo && <small>Demo mode. No proposal will be sent.</small>}
          </>
        ) : (
          <>
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                className="form-control"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="form-control"
              />
            </label>
          </>
        )}
        {error && (
          <div role="alert" className="alert alert-danger">
            {error}
          </div>
        )}
        <button disabled={busy} className="btn btn-primary">
          {busy
            ? "Please wait…"
            : match
              ? demo
                ? "Simulate proposal"
                : "Send proposal"
              : "Sign in"}
        </button>
      </form>
    </dialog>
  );
}
