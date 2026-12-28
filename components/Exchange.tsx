import { useEffect, useState } from "react";
import { CalendarDays, Coins, Star } from "lucide-react";
import { api } from "../lib/model";
import { TradeGate } from "./TradeGate";
import { Trade } from "../lib/trades";
export function Book({ id }: { id: string }) {
  const [wallet, set] = useState<{ balance: number } | null>(),
    [status, show] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    api<{ id: string } | null>("session")
      .then((s) => (s ? api<{ balance: number }>("community/home") : null))
      .then(set)
      .catch(() => set(null));
  }, []);
  if (!wallet) return <a href="/account">Sign in to book a session</a>;
  return (
    <TradeGate>
      <div className="border-top pt-3">
        <p>
          <Coins size={18} /> {wallet.balance} available · Reserve one credit
          until you complete or cancel this session.
        </p>
        {status === "Booked" ? (
          <a href="/trades">Request sent · View trades</a>
        ) : (
          <>
            <button
              disabled={busy || wallet.balance < 1}
              className="btn btn-primary"
              onClick={async () => {
                lock(true);
                try {
                  await api("community/book/" + id, {});
                  show("Booked");
                  set({ balance: wallet.balance - 1 });
                } catch (e) {
                  show((e as Error).message);
                } finally {
                  lock(false);
                }
              }}
            >
              Book for 1 credit
            </button>
            <p role="status">{status}</p>
          </>
        )}
      </div>
    </TradeGate>
  );
}
export function Review({ id }: { id: string }) {
  const [rating, rate] = useState(0),
    [error, fail] = useState(""),
    [saved, save] = useState<{ stars?: number; feedback?: string }>();
  useEffect(() => {
    api<{ stars?: number }>("community/review/" + id)
      .then(save)
      .catch((e) => fail(e.message));
  }, [id]);
  if (saved?.stars)
    return (
      <div className="inset mt-3">
        <b>Your review · {saved.stars}/5</b>
        <div>{saved.feedback}</div>
      </div>
    );
  return (
    <details className="inset mt-3">
      <summary>Rate this exchange</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const feedback = new FormData(e.currentTarget).get(
            "feedback",
          ) as string;
          try {
            await api("community/review/" + id, { stars: rating, feedback });
            save({ stars: rating, feedback });
          } catch (e) {
            fail((e as Error).message);
          }
        }}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            className="py-2 pe-2"
            type="button"
            key={i}
            aria-label={i + " stars"}
            aria-pressed={rating === i}
            onClick={() => rate(i)}
          >
            <Star fill={i <= rating ? "#ffbd40" : "white"} color="#946516" />
          </button>
        ))}
        <textarea
          className="form-control"
          name="feedback"
          required
          maxLength={600}
          aria-label="Public review"
          placeholder="What did you learn? This review will be public."
        />
        <button disabled={!rating} className="btn btn-primary mt-2">
          Publish review
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
export function Schedule({
  trade: t,
  me,
  updated,
}: {
  trade: Trade;
  me: string;
  updated: () => void;
}) {
  const [error, fail] = useState(""),
    [time, set] = useState("");
  async function send(confirm: boolean) {
    try {
      await api("community/schedule/" + t.id, {
        when: confirm ? t.starts_at : new Date(time).toISOString(),
        confirm,
      });
      fail("");
      updated();
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <div className="inset mt-3">
      <b>
        <CalendarDays size={18} />{" "}
        {t.starts_at
          ? new Date(t.starts_at).toLocaleString()
          : "Plan a session"}
      </b>
      {t.starts_at && (
        <p>
          {t.confirmed ? (
            "Confirmed"
          ) : t.proposed_by === me ? (
            "Waiting for your partner"
          ) : (
            <button
              className="btn btn-primary btn-sm mt-2"
              onClick={() => send(true)}
            >
              Confirm time
            </button>
          )}
        </p>
      )}
      <details>
        <summary>
          {t.starts_at ? "Suggest another time" : "Choose a time"} · 60 minutes
        </summary>
        <div className="d-flex flex-wrap gap-2 mt-2">
          <input
            aria-label="Session time"
            className="form-control w-auto"
            type="datetime-local"
            value={time}
            onChange={(e) => set(e.target.value)}
          />
          <button
            disabled={!time}
            className="btn btn-primary"
            onClick={() => send(false)}
          >
            Propose time
          </button>
        </div>
        <small>
          Times use your device’s time zone. A new proposal replaces the
          previous time.
        </small>
      </details>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function invite(t: Trade) {
  const stamp = (n: number) =>
    new Date(n).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const start = Date.parse(t.starts_at!);
  return (
    "data:text/calendar;charset=utf-8," +
    encodeURIComponent(
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//SkillLoop//Sessions//EN",
        "BEGIN:VEVENT",
        "UID:" + t.id + "@skillloop.local",
        "DTSTAMP:" + stamp(Date.now()),
        "DTSTART:" + stamp(start),
        "DTEND:" + stamp(start + 3600000),
        "SUMMARY:SkillLoop session",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:SkillLoop session",
        "TRIGGER:-PT15M",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n"),
    )
  );
}
export function Calendar({
  trades,
  open,
}: {
  trades: Trade[];
  open: (t: Trade) => void;
}) {
  const [month, set] = useState(() => new Date());
  const year = month.getFullYear(),
    m = month.getMonth();
  const dates = trades
    .filter((t) => t.status === "accepted" && t.starts_at)
    .sort((a, b) => Date.parse(a.starts_at!) - Date.parse(b.starts_at!));
  const events = dates.filter((t) => {
    const d = new Date(t.starts_at!);
    return d.getMonth() === m && d.getFullYear() === year;
  });
  return (
    <details
      open={
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).has("calendar")
      }
      className="card p-3 mb-3"
    >
      <summary>
        <CalendarDays size={18} /> Session calendar · {dates.length} scheduled
      </summary>
      <div className="row g-4 mt-0">
        <div className="col-md-5">
          <div className="d-flex justify-content-between">
            <button
              aria-label="Previous month"
              onClick={() => set(new Date(year, m - 1, 1))}
            >
              ←
            </button>
            <b>
              {month.toLocaleString(undefined, {
                month: "long",
                year: "numeric",
              })}
            </b>
            <button
              aria-label="Next month"
              onClick={() => set(new Date(year, m + 1, 1))}
            >
              →
            </button>
          </div>
          <div className="month">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((x) => (
              <small key={x}>{x}</small>
            ))}
            {Array.from(
              { length: new Date(year, m + 1, 0).getDate() },
              (_, i) => {
                const event = events.find(
                  (t) => new Date(t.starts_at!).getDate() === i + 1,
                );
                return (
                  <button
                    key={i}
                    style={{
                      gridColumnStart: i
                        ? undefined
                        : new Date(year, m, 1).getDay() + 1,
                    }}
                    disabled={!event}
                    onClick={() => event && open(event)}
                  >
                    {i + 1}
                  </button>
                );
              },
            )}
          </div>
        </div>
        <div className="col-md-7">
          {!events.length && (
            <p>
              No sessions this month. Open an active trade to suggest a time.
            </p>
          )}
          {events.map((t) => (
            <div key={t.id} className="border-bottom py-2">
              <button className="text-start" onClick={() => open(t)}>
                <b>{t.offer_title}</b>
                <br />
                {new Date(t.starts_at!).toLocaleString()}
              </button>{" "}
              ·{" "}
              {t.confirmed ? (
                <a download="SkillLoop.ics" href={invite(t)}>
                  Add to calendar
                </a>
              ) : (
                "Proposed"
              )}
            </div>
          ))}
        </div>
      </div>
    </details>
  );
}
