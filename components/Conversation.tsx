import { useEffect, useRef, useState, FormEvent } from "react";
import { api } from "../lib/model";
import { Trade, Message, merge, replay } from "../lib/trades";
import { Send, MapPin } from "lucide-react";
import { Point } from "../lib/listings";

export default function Conversation({
  trade,
  me,
  live,
  revision,
  online,
}: {
  trade: Trade;
  me: string;
  live: Message[];
  revision: number;
  online: boolean;
}) {
  const [history, store] = useState<Message[]>([]),
    [body, edit] = useState(""),
    [busy, work] = useState(false),
    [error, fail] = useState(""),
    [location, point] = useState<Point>(),
    [placeError, placeFail] = useState("");
  const active = trade.status === "accepted";
  const path = "trades/" + trade.id + "/messages";
  const cursor = useRef("0");
  const scroll = useRef<HTMLDivElement>(null);
  const messages = merge(
    history,
    live.filter((x) => x.trade_id === trade.id),
  );
  useEffect(() => {
    const c = new AbortController();
    replay<Message>(path, c.signal, cursor.current)
      .then((rows) => {
        if (!c.signal.aborted) {
          if (rows.length) cursor.current = rows[rows.length - 1].id;
          store((old) => merge(old, rows));
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(e.message);
      });
    return () => c.abort();
  }, [path, revision, active]);
  useEffect(() => {
    point(undefined);
    placeFail("");
    if (!active || !online || trade.credit) return;
    const c = new AbortController();
    api<Point>(
      "listings/" + trade.want_id + "/meetup/" + trade.id,
      undefined,
      c.signal,
    )
      .then((x) => {
        if (!c.signal.aborted) point(x);
      })
      .catch((e) => {
        if (!c.signal.aborted) placeFail(e.message);
      });
    return () => c.abort();
  }, [active, online, trade.want_id, trade.id]);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [messages.length]);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!active || busy || !body.trim()) return;
    work(true);
    fail("");
    try {
      const msg = await api<Message>(path, { body: body.trim() });
      store((old) => merge(old, [msg]));
      edit("");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  return (
    <section className="mt-3">
      {active && online && !trade.credit && (
        <p className="rounded-3 bg-light p-2">
          <MapPin size={16} />{" "}
          {location
            ? "Private meetup · " + location.lat + ", " + location.lon
            : placeError || "Checking meetup…"}
        </p>
      )}
      <h3>Conversation</h3>
      <div
        ref={scroll}
        role="log"
        aria-label="Messages"
        className="d-flex flex-column gap-2 py-2"
        style={{ maxHeight: 320, overflowY: "auto" }}
      >
        {!messages.length && <small>No messages yet.</small>}
        {messages.map((m) => (
          <div
            key={m.id}
            className={
              "p-2 px-3 rounded-4 " +
              (m.sender === me
                ? "align-self-end text-white bg-primary"
                : "align-self-start bg-light")
            }
            style={{ maxWidth: "88%", whiteSpace: "pre-wrap" }}
          >
            <div>{m.body}</div>
            <time className="small opacity-75" dateTime={m.created_at}>
              {new Date(m.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </div>
        ))}
      </div>
      {active ? (
        <form className="d-flex mt-2 gap-2" onSubmit={send}>
          <input
            className="form-control"
            aria-label="Message"
            placeholder="Write a message"
            value={body}
            disabled={busy}
            onChange={(e) => edit(e.target.value)}
            maxLength={2000}
          />
          <button
            className="btn btn-primary"
            aria-label="Send message"
            disabled={busy || !body.trim()}
          >
            <Send size={17} />
          </button>
        </form>
      ) : (
        <small>Chat closed · Read only</small>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
