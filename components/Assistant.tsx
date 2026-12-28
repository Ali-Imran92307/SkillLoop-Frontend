"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ArrowLeftRight,
  Coins,
  GraduationCap,
  MessageCircleQuestion,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { respond, starters, type Lookup, type Reply } from "../lib/assistant";
import { api, authEvents } from "../lib/model";
import type { Listing } from "../lib/listings";
import { useDialog } from "./useDialog";
import styles from "./Assistant.module.css";

type Turn = {
  question: string;
  reply: Reply;
  results?: Listing[];
  next?: Lookup;
  failed?: boolean;
};
const icons = [Search, GraduationCap, ArrowLeftRight, Coins, ShieldCheck];
const pageSize = 3;

async function lookup(
  question: string,
  search: Lookup,
  signal: AbortSignal,
): Promise<Turn> {
  const { type, keyword, offset } = search;
  const params = new URLSearchParams({
    type,
    keyword,
    limit: String(pageSize + 1),
    offset: String(offset),
  });
  const rows = await api<Listing[]>("listings?" + params, undefined, signal);
  const results = rows.slice(0, pageSize);
  const subject =
    (type === "offer" ? "offers" : "requests") + " for “" + keyword + "”";
  const text = results.length
    ? (offset ? "More " : "Public ") + subject
    : "I found no " +
      (offset ? "more " : "") +
      "public " +
      subject +
      ". Try a shorter keyword or a different skill.";
  return {
    question,
    reply: { text, search },
    results,
    next:
      rows.length > pageSize
        ? { ...search, offset: offset + pageSize }
        : undefined,
  };
}

export default function Assistant() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  useEffect(() => {
    function reset() {
      setOpen(false);
      setTurns([]);
    }
    authEvents?.addEventListener("message", reset);
    window.addEventListener("session-expired", reset);
    return () => {
      authEvents?.removeEventListener("message", reset);
      window.removeEventListener("session-expired", reset);
    };
  }, []);
  return (
    <>
      <button
        type="button"
        className={styles.launcher}
        aria-label="Ask SkillLoop"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        title="Ask SkillLoop"
      >
        <MessageCircleQuestion size={23} aria-hidden />
        <span>Ask SkillLoop</span>
      </button>
      {open && (
        <Chat turns={turns} update={setTurns} close={() => setOpen(false)} />
      )}
    </>
  );
}

function Chat({
  turns,
  update,
  close,
}: {
  turns: Turn[];
  update: (next: Turn[]) => void;
  close: () => void;
}) {
  const dialog = useDialog();
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const last = turns.at(-1);
  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true });
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    if (log.current)
      log.current.scrollTop =
        pending || turns.length ? log.current.scrollHeight : 0;
  }, [turns, pending]);

  function clear() {
    active.current?.abort();
    active.current = null;
    setDraft("");
    setPending("");
    update([]);
    input.current?.focus();
  }

  async function send(value: string, lookupRequest?: Lookup) {
    const question = value.trim();
    if (!question || active.current) return;
    if (/^(?:start over|clear chat|reset chat)$/i.test(question))
      return clear();
    setDraft("");
    input.current?.focus({ preventScroll: true });
    const reply = respond(question, last?.reply);
    const search =
      lookupRequest ??
      (/^(?:show more|more|next|next page)[.!?]?$/i.test(question)
        ? last?.next
        : last?.failed && /^retry(?: search)?$/i.test(question)
          ? last.reply.search
          : reply.search);
    const add = (turn: Turn) => update([...turns.slice(-29), turn]);
    if (!search) {
      add({ question, reply });
      return;
    }
    const request = new AbortController();
    active.current = request;
    setPending(question);
    const timer = window.setTimeout(() => request.abort(), 12000);
    try {
      const turn = await lookup(question, search, request.signal);
      if (active.current === request) add(turn);
    } catch {
      if (active.current === request)
        add({
          question,
          failed: true,
          reply: {
            text: "I couldn’t load the listings. Try again, or ask me about SkillLoop while search is unavailable.",
            search,
          },
        });
    } finally {
      window.clearTimeout(timer);
      if (active.current === request) {
        active.current = null;
        setPending("");
      }
    }
  }

  return (
    <dialog
      ref={dialog}
      className={styles.chat}
      aria-labelledby="assistant-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={styles.bar}>
        <img src="/icon.svg" alt="" width="38" height="38" />
        <div className="me-auto">
          <h2 id="assistant-title">Ask SkillLoop</h2>
          <small>Help &amp; public listings</small>
        </div>
        {(last || pending || draft) && (
          <button
            type="button"
            onClick={clear}
            title="Start over"
            aria-label="Start over"
          >
            <RotateCcw size={18} />
          </button>
        )}
        <button type="button" aria-label="Close assistant" onClick={close}>
          <X size={22} />
        </button>
      </div>
      <div ref={log} className={styles.history}>
        {!last && !pending && (
          <div className={styles.welcome}>
            <h3>What can I help you with?</h3>
            <p>
              Find someone to swap skills with or ask how the marketplace works.
            </p>
            {starters.map((label, i) => {
              const Icon = icons[i];
              return (
                <button key={label} type="button" onClick={() => send(label)}>
                  <Icon aria-hidden size={19} />
                  {label}
                  <ArrowRight className="ms-auto" size={17} aria-hidden />
                </button>
              );
            })}
          </div>
        )}
        <div
          role="log"
          aria-live="polite"
          aria-label="Conversation"
          aria-relevant="additions text"
        >
          {turns.map(({ question, reply, results }, i) => (
            <div className={styles.turn} key={i}>
              <div className={styles.question}>
                <span className="visually-hidden">You asked </span>
                {question}
              </div>
              <div className={styles.answer}>
                <span className="visually-hidden">SkillLoop answered </span>
                {reply.text}
                {reply.link && (
                  <a className={styles.link} href={reply.link}>
                    Open {reply.link === "/account" ? "Account" : "Trades"}{" "}
                    <ArrowUpRight size={16} aria-hidden />
                  </a>
                )}
                {results?.map((item) => (
                  <details key={item.id} className={styles.card}>
                    <summary>
                      {item.title}
                      <small>
                        {item.category} · Trust {item.trust}/100
                      </small>
                    </summary>
                    <p>{item.description}</p>
                    <a
                      className={styles.link}
                      href={"/members/" + encodeURIComponent(item.owner)}
                    >
                      View profile <ArrowUpRight size={16} aria-hidden />
                    </a>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>
        {pending ? (
          <div className={styles.turn}>
            <div className={styles.question}>{pending}</div>
            <div role="status" className={styles.answer}>
              <span
                className="spinner-border spinner-border-sm me-2"
                aria-hidden
              />
              Searching public listings…
            </div>
          </div>
        ) : (
          last && (
            <div className={styles.prompts}>
              {last.failed && (
                <button onClick={() => send("Retry search", last.reply.search)}>
                  Retry search
                </button>
              )}
              {last.next && (
                <button onClick={() => send("Show more", last.next)}>
                  Show more
                </button>
              )}
              {(last.reply.prompts ?? starters.slice(0, 2)).map((q) => (
                <button key={q} onClick={() => send(q)}>
                  {q}
                </button>
              ))}
            </div>
          )
        )}
      </div>
      <form
        className={styles.entry}
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <div>
          <input
            ref={input}
            aria-label="Ask a question"
            name="question"
            autoComplete="off"
            maxLength={240}
            placeholder={
              last?.reply.asking
                ? "Enter a skill name…"
                : "Ask a question or type “Find React”"
            }
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button
            aria-label="Send question"
            type="submit"
            disabled={!draft.trim() || !!pending}
          >
            <ArrowUp aria-hidden size={21} />
          </button>
        </div>
        <small>Chat stays in this tab. Searches go to SkillLoop.</small>
      </form>
    </dialog>
  );
}
