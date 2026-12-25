import { useEffect, useRef, useState, FormEvent } from "react";
import { api } from "../lib/model";
import { Trade, Message, merge, replay } from "../lib/trades";
import { Send, MapPin, Paperclip } from "lucide-react";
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
  async function upload(file: File) {
    if (
      !file.size ||
      file.size > 5242880 ||
      !/[.](pdf|png|jpe?g|txt)$/i.test(file.name)
    ) {
      fail("Choose a PNG, JPG, PDF or text file up to 5 MB.");
      return;
    }
    const data = new FormData();
    data.set("file", file);
    work(true);
    fail("");
    try {
      const res = await fetch("/api/trades/" + trade.id + "/files", {
        method: "POST",
        body: data,
      });
      if (!res.ok)
        throw Error("Upload failed. Check the file type and trade status.");
      const message = await res.json();
      store((old) => merge(old, [message]));
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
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
    <section className="conversation mt-3">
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
        className="messages"
        tabIndex={0}
      >
        {!messages.length && (
          <small>
            {active
              ? "No messages yet. Introduce yourself or suggest a time to meet."
              : "No messages in this trade."}
          </small>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={"bubble " + (m.sender === me ? "mine" : "theirs")}
          >
            <span className="visually-hidden">
              {m.sender === me ? "You" : "Partner"}
            </span>
            {m.attachment ? (
              <a
                className="d-block text-reset"
                download={m.attachment.name}
                href={"/api/trades/" + trade.id + "/files/" + m.id}
              >
                {m.attachment.type.startsWith("image/") && (
                  <img
                    loading="lazy"
                    src={"/api/trades/" + trade.id + "/files/" + m.id}
                    alt="Shared image"
                    className="d-block img-fluid rounded mb-1"
                    style={{ maxHeight: 180 }}
                  />
                )}
                {m.attachment.name} · {Math.ceil(m.attachment.size / 1024)} KB
              </a>
            ) : (
              <div>{m.body}</div>
            )}
            <time className="small" dateTime={m.created_at}>
              {new Date(m.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </div>
        ))}
      </div>
      {active ? (
        <form className="composer" onSubmit={send}>
          <label
            className="btn btn-outline-primary px-2 align-content-center"
            title="Attach JPG, PNG, PDF or text up to 5 MB"
          >
            <Paperclip size={18} />
            <input
              type="file"
              className="visually-hidden"
              aria-label="Attach file"
              disabled={busy}
              accept=".jpg,.jpeg,.png,.pdf,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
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
