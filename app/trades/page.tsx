"use client";
import { Schedule, Calendar, Review } from "../../components/Exchange";
import { useState, useEffect, useRef } from "react";
import { ArrowRightLeft, Bell, Plus, RefreshCw } from "lucide-react";
import { Auth, useExpiry } from "../../components/Auth";
import Propose from "../../components/Propose";
import Conversation from "../../components/Conversation";
import {
  Trade,
  Message,
  Notice,
  Box,
  box,
  actions,
  merge,
  replay,
} from "../../lib/trades";
import { api } from "../../lib/model";
type Session = { id: string; expiresAt: number };
export default function Trades() {
  const [session, set] = useState<Session | null>(),
    [error, fail] = useState(""),
    [expired, expire] = useState(false);
  useExpiry(session?.expiresAt);
  useEffect(() => {
    const c = new AbortController();
    const end = () => {
      c.abort();
      expire(true);
      set(null);
    };
    window.addEventListener("session-expired", end);
    api<Session | null>("session", undefined, c.signal)
      .then((s) => {
        if (!c.signal.aborted) set(s);
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(e.message);
      });
    return () => {
      c.abort();
      window.removeEventListener("session-expired", end);
    };
  }, []);
  return (
    <main className="container">
      {session === null ? (
        <section className="card mx-auto p-4 mt-4" style={{ maxWidth: 460 }}>
          <Auth expired={expired} done={() => location.reload()} />
        </section>
      ) : session ? (
        <Inbox me={session.id} />
      ) : error ? (
        <p role="alert">
          {error}{" "}
          <button className="btn" onClick={() => location.reload()}>
            Retry
          </button>
        </p>
      ) : (
        <p role="status">Loading trades…</p>
      )}
    </main>
  );
}
function Inbox({ me }: { me: string }) {
  const [trades, setTrades] = useState<Trade[]>(),
    [notices, setNotices] = useState<Notice[]>([]),
    [unread, count] = useState(0),
    [messages, append] = useState<Message[]>([]);
  const [tab, select] = useState<Box>("Incoming"),
    [selected, focus] = useState(""),
    [alerts, toggle] = useState(false),
    [proposal, propose] = useState<string | null>(null);
  const [busy, work] = useState(false),
    [error, fail] = useState(""),
    [online, connect] = useState(false),
    [revision, refresh] = useState(0),
    [vouched, vouch] = useState<string[]>([]);
  const list = trades?.filter((t) => box(t, me) === tab) ?? [];
  const current = trades?.find((t) => t.id === selected) ?? list[0];
  const room = current?.status === "accepted" ? current.id : "";
  const cursor = useRef<Record<string, string>>({});
  const sync = () => refresh((n) => n + 1);
  useEffect(() => {
    const want = new URLSearchParams(location.search).get("want");
    if (want) propose(want);
  }, []);
  useEffect(() => {
    const c = new AbortController();
    const signal = c.signal;
    Promise.all([
      api<Trade[]>("trades", undefined, signal),
      replay<Notice>("notifications", signal),
      api<{ unread: number }>("notifications/unread", undefined, signal),
    ])
      .then(([all, feed, badge]) => {
        if (signal.aborted) return;
        setTrades(all);
        setNotices((old) => merge(old, feed));
        count(badge.unread);
      })
      .catch((e) => {
        if (!signal.aborted) fail(e.message);
      });
    return () => c.abort();
  }, [revision]);
  useEffect(() => {
    if (current && selected) select(box(current, me));
  }, [current, selected, me]);
  useEffect(() => {
    let source: EventSource;
    let timer: number;
    function receive(rows: Message[]) {
      append((old) => merge(old, rows));
    }
    function start() {
      source = new EventSource(
        "/api/live" +
          (room
            ? "?trade=" + room + "&after=" + (cursor.current[room] || "0")
            : ""),
      );
      source.onerror = () => {
        source.close();
        connect(false);
        if (navigator.onLine) {
          sync();
          timer = window.setTimeout(start, 2200);
        }
      };
      source.onmessage = (e) => {
        const { kind, data } = JSON.parse(e.data);
        if (kind === "ready") {
          connect(true);
          sync();
          if (room && data?.length) {
            receive(data);
            cursor.current[room] = data[data.length - 1].id;
          }
        }
        if (kind === "message") receive([data]);
        if (kind === "trade") {
          setTrades((old) => [
            data,
            ...(old || []).filter((t) => t.id !== data.id),
          ]);
          sync();
        }
        if (kind === "notification") setNotices((old) => merge(old, [data]));
        if (kind === "unread") count(data.unread);
        if (kind === "expired") {
          source.close();
          connect(false);
          window.dispatchEvent(new Event("session-expired"));
        }
      };
    }
    function offline() {
      clearTimeout(timer);
      source?.close();
      connect(false);
    }
    function reconnect() {
      offline();
      start();
    }
    window.addEventListener("offline", offline);
    window.addEventListener("online", reconnect);
    connect(false);
    if (navigator.onLine) start();
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", reconnect);
      clearTimeout(timer);
      source?.close();
    };
  }, [room]);
  function open(t: Trade) {
    select(box(t, me));
    focus(t.id);
    toggle(false);
    fail("");
  }
  async function act(t: Trade, action: string) {
    if (busy || !actions(t, me).includes(action)) return;
    work(true);
    fail("");
    try {
      const path = "trades/" + t.id + "/" + action.toLowerCase();
      if (action === "Vouch") {
        await api(path, {});
        vouch((old) => [...old, t.id]);
      } else {
        const updated = await api<Trade>(path, undefined, undefined, "PATCH");
        setTrades((old) =>
          old?.map((x) => (x.id === updated.id ? updated : x)),
        );
        open(updated);
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      sync();
      work(false);
    }
  }
  async function read(n: Notice) {
    try {
      const result = await api<Notice>(
        "notifications/" + n.id + "/read",
        undefined,
        undefined,
        "PATCH",
      );
      setNotices((old) => merge(old, [result]));
      sync();
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <>
      <div className="trade-heading d-flex flex-wrap gap-2 align-items-center mb-4">
        <h1 className="me-auto mb-0">Trades</h1>
        <small className={online ? "tag" : "text-secondary"} aria-live="polite">
          {online ? "Live" : "Connecting…"}
        </small>
        <button
          aria-label="Refresh trades"
          className="btn btn-light"
          onClick={() => {
            fail("");
            sync();
          }}
        >
          <RefreshCw size={17} />
        </button>
        <button
          className="btn btn-outline-primary"
          aria-expanded={alerts}
          onClick={() => toggle(!alerts)}
        >
          <Bell size={17} /> Notifications{" "}
          <span className="badge text-bg-primary">{unread}</span>
        </button>
        <button className="btn btn-primary" onClick={() => propose("")}>
          <Plus size={18} /> New proposal
        </button>
      </div>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}{" "}
          <button
            onClick={() => {
              fail("");
              sync();
            }}
          >
            Retry
          </button>
        </p>
      )}
      {alerts && (
        <section
          className="card p-3 mb-4 overflow-auto"
          style={{ maxHeight: 340 }}
        >
          {!notices.length && <p>No notifications yet.</p>}
          {notices
            .slice()
            .reverse()
            .map((n) => {
              const trade = trades?.find((t) => t.id === n.trade_id);
              return (
                <div
                  key={n.id}
                  className="d-flex gap-2 align-items-center flex-wrap border-bottom py-2"
                >
                  <button
                    className="text-start me-auto"
                    disabled={!trade}
                    onClick={() => trade && open(trade)}
                  >
                    <b>
                      {n.kind === "message"
                        ? "New message"
                        : n.kind === "pending"
                          ? "New proposal"
                          : "Trade " + n.kind}
                    </b>{" "}
                    · {trade?.offer_title}
                    <br />
                    <small>{new Date(n.created_at).toLocaleString()}</small>
                  </button>
                  {n.read_at ? (
                    <small>Read</small>
                  ) : (
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => read(n)}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              );
            })}
        </section>
      )}
      <div className="trade-tabs mb-3">
        {(["Incoming", "Sent", "Active", "Past"] as Box[]).map((name) => (
          <button
            key={name}
            className={"btn " + (tab === name ? "btn-dark" : "btn-light")}
            aria-pressed={tab === name}
            onClick={() => {
              select(name);
              focus("");
              fail("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {trades && <Calendar trades={trades} open={open} />}
      {!trades ? (
        !error && <p role="status">Loading exchanges…</p>
      ) : !list.length ? (
        <section className="card empty-trades" role="status">
          <ArrowRightLeft size={28} aria-hidden />
          <h2>No {tab.toLowerCase()} trades yet.</h2>
          <p>
            {tab === "Incoming"
              ? "Requests from other members will appear here. You can also start a new proposal."
              : tab === "Active"
                ? "Accepted trades appear here, with a conversation and scheduling options."
                : tab === "Sent"
                  ? "Choose New proposal to offer a skill in response to a request."
                  : "Completed and closed exchanges will appear here."}
          </p>
        </section>
      ) : (
        <div className="row g-3">
          <div className="col-lg-4">
            <div className="trade-list">
              {list.map((t) => (
                <button
                  className={
                    "card text-start p-3 " +
                    (t.id === current?.id ? "border-primary" : "")
                  }
                  key={t.id}
                  aria-pressed={t.id === current?.id}
                  onClick={() => open(t)}
                >
                  <strong>{t.offer_title}</strong>
                  <span>{t.want_title}</span>
                  <small className="text-capitalize mt-2">
                    {t.status} · {new Date(t.updated_at).toLocaleDateString()}
                  </small>
                </button>
              ))}
            </div>
          </div>
          {current && (
            <section className="col-lg-8">
              <div className="card p-3 p-md-4">
                <div className="d-flex justify-content-between mb-3">
                  <a
                    className="link-primary"
                    href={
                      "/members/" +
                      (current.sender === me
                        ? current.recipient
                        : current.sender)
                    }
                  >
                    Partner profile
                  </a>
                  <b className="tag text-capitalize">{current.status}</b>
                </div>
                <div className="trade-pair">
                  <div className="trade-skill">
                    <small>
                      {current.credit
                        ? "Skill session"
                        : current.sender === me
                          ? "Your offer"
                          : "Their offer"}
                    </small>
                    <h2 className="fs-5">{current.offer_title}</h2>
                  </div>
                  <div className="trade-arrow">
                    <ArrowRightLeft size={18} />
                  </div>
                  <div className="trade-skill">
                    <small>
                      {current.credit
                        ? me === current.sender
                          ? "You pay"
                          : "You earn"
                        : current.sender === me
                          ? "Their request"
                          : "Your request"}
                    </small>
                    <h2 className="fs-5">{current.want_title}</h2>
                  </div>
                </div>
                {current.note && <p className="mt-3 mb-0">{current.note}</p>}
                {current.credit && (
                  <small className="mt-2">
                    The learner confirms completion to release the reserved
                    credit.
                  </small>
                )}
                {!current.credit &&
                  current.recipient === me &&
                  current.status === "pending" && (
                    <small className="mt-3">
                      Accepting shares your request’s exact meetup with this
                      partner until the trade ends.
                    </small>
                  )}
                <div className="d-flex flex-wrap gap-2 mt-3">
                  {actions(current, me).map((a, i) => (
                    <button
                      key={a}
                      className={
                        "btn " + (i ? "btn-outline-secondary" : "btn-primary")
                      }
                      disabled={busy || vouched.includes(current.id)}
                      onClick={() => act(current, a)}
                    >
                      {vouched.includes(current.id) ? "Vouched" : a}
                    </button>
                  ))}
                </div>
                {current.status === "accepted" && (
                  <Schedule
                    key={"schedule-" + current.id}
                    trade={current}
                    me={me}
                    updated={sync}
                  />
                )}
                {current.status === "completed" && (
                  <Review key={"review-" + current.id} id={current.id} />
                )}
                {["accepted", "completed", "cancelled"].includes(
                  current.status,
                ) && (
                  <Conversation
                    key={current.id}
                    trade={current}
                    me={me}
                    live={messages}
                    online={online}
                    revision={revision}
                  />
                )}
              </div>
            </section>
          )}
        </div>
      )}
      {proposal !== null && (
        <Propose
          me={me}
          want={proposal}
          close={() => propose(null)}
          sent={(t) => {
            setTrades((old) => [
              t,
              ...(old || []).filter((x) => x.id !== t.id),
            ]);
            open(t);
            propose(null);
            sync();
          }}
        />
      )}
    </>
  );
}
