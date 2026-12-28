import { useDialog } from "./useDialog";
import { Auth } from "./Auth";
import { TradeGate } from "./TradeGate";
import { useState, FormEvent } from "react";
import { X } from "lucide-react";
import { api, Match } from "../lib/model";
export function Dialog({
  partner,
  expired,
  match,
  demo,
  close,
  done,
}: {
  partner?: string;
  expired: boolean;
  match?: Match;
  demo: boolean;
  close: () => void;
  done: () => void;
}) {
  const ref = useDialog(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);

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
      }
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
      {!match ? (
        <Auth expired={expired} close={close} done={done} />
      ) : (
        <form className="modal-content gap-3" onSubmit={submit}>
          <div className="d-flex justify-content-between">
            <h2 id="dialog-title">Review proposal</h2>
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
          <>
            <div className="exchange-review">
              <p>
                <small>Trading with</small>
                <strong>{partner}</strong>
                <span className="score">Trust {match.trust}/100</span>
              </p>
              <p>
                <small>You offer</small>
                <strong>{match.bestOfferTitle}</strong>
              </p>
              <p>
                <small>Their featured skill</small>
                <strong>{match.listingTitle}</strong>
              </p>
            </div>
            <small>
              This proposal responds to {partner}’s matching request. Agree on
              what you’ll receive together.
            </small>
            <label>
              Message (optional)
              <textarea
                name="note"
                placeholder="Suggest a time or describe what you’d like to learn."
                className="form-control"
                rows={3}
                maxLength={1000}
              />
            </label>
            {demo && <small>Demo mode. No proposal will be sent.</small>}
          </>
          {error && (
            <div role="alert" className="alert alert-danger">
              {error}
            </div>
          )}
          {demo ? (
            <button disabled={busy} className="btn btn-primary">
              Simulate proposal
            </button>
          ) : (
            <TradeGate>
              <button disabled={busy} className="btn btn-primary">
                {busy ? "Please wait…" : "Send proposal"}
              </button>
            </TradeGate>
          )}
        </form>
      )}
    </dialog>
  );
}
