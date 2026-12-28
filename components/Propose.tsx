import { useDialog } from "./useDialog";
import { TradeGate } from "./TradeGate";
import { useEffect, useState, FormEvent } from "react";
import { api } from "../lib/model";
import { Listing } from "../lib/listings";
import { Trade } from "../lib/trades";
import { X } from "lucide-react";
export default function Propose({
  me,
  want,
  close,
  sent,
}: {
  me: string;
  want: string;
  close: () => void;
  sent: (trade: Trade) => void;
}) {
  const ref = useDialog();
  const [busy, work] = useState(false),
    [error, fail] = useState(""),
    [options, set] = useState<{ offers: Listing[]; wants: Listing[] }>();
  useEffect(() => {
    const c = new AbortController();
    async function load() {
      const mine = await api<Listing[]>("listings/mine", undefined, c.signal);
      const wants: Listing[] = [];
      for (let offset = 0; !c.signal.aborted; offset += 100) {
        const page = await api<Listing[]>(
          "listings?type=want&limit=100&offset=" + offset,
          undefined,
          c.signal,
        );
        wants.push(...page.filter((x) => x.owner !== me));
        if (page.length < 100) break;
      }
      if (!c.signal.aborted)
        set({
          offers: mine.filter(
            (x) => x.status === "published" && x.type === "offer",
          ),
          wants,
        });
    }
    load().catch((e) => {
      if (!c.signal.aborted) fail(e.message);
    });
    return () => c.abort();
  }, [me]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    work(true);
    fail("");
    try {
      sent(
        await api<Trade>(
          "trades",
          Object.fromEntries(new FormData(e.currentTarget)),
        ),
      );
    } catch (e) {
      fail((e as Error).message);
      work(false);
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="new-trade"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="d-flex justify-content-between mb-4">
        <h2 id="new-trade">New proposal</h2>
        <button
          className="btn"
          aria-label="Close"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <TradeGate>
        {!options ? (
          !error && <p role="status">Loading listings…</p>
        ) : !options.offers.length ? (
          <p role="status">
            Publish an offer in Listings before proposing a trade.
          </p>
        ) : !options.wants.length ? (
          <p role="status">No requests from other members yet.</p>
        ) : (
          <form className="d-grid gap-3" onSubmit={submit}>
            <label>
              Your offer
              <select
                name="offerId"
                className="form-select"
                required
                defaultValue=""
              >
                <option value="">Choose an offer</option>
                {options.offers.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} · {x.id.slice(0, 6)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Their request
              <select
                name="wantId"
                className="form-select"
                required
                defaultValue={
                  options.wants.some((x) => x.id === want) ? want : ""
                }
              >
                <option value="">Choose a request</option>
                {options.wants.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} · {x.id.slice(0, 6)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Message (optional)
              <textarea
                rows={3}
                placeholder="Introduce yourself and suggest a time."
                name="note"
                maxLength={1000}
                className="form-control"
              />
            </label>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Sending…" : "Send proposal"}
            </button>
          </form>
        )}
      </TradeGate>
      {error && (
        <p role="alert" className="text-danger mt-2">
          {error}
        </p>
      )}
    </dialog>
  );
}
