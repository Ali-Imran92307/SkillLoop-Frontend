import { NextRequest } from "next/server";
import { io } from "socket.io-client";

// The private bearer token stays in the server process. Each stream owns one socket.
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const token = req.cookies.get("skillloop_session")?.value;
  if (!token) return new Response(null, { status: 401 });
  const tradeId = req.nextUrl.searchParams.get("trade");
  const after = req.nextUrl.searchParams.get("after") || "0";
  if (
    (tradeId && !/^[a-f0-9-]{36}$/.test(tradeId)) ||
    !/^\d{1,19}$/.test(after)
  )
    return new Response(null, { status: 400 });
  const origin = new URL(
    process.env.SKILLLOOP_API_URL || "http://127.0.0.1:3000/api",
  ).origin;
  const socket = io(origin, {
    auth: { token },
    forceNew: true,
    autoConnect: false,
    reconnection: false,
    transports: ["websocket"],
    timeout: 8000,
  });
  let stop = () => {};
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const encoder = new TextEncoder();
      function emit(kind: string, data: unknown = null) {
        if (!closed)
          controller.enqueue(
            encoder.encode("data: " + JSON.stringify({ kind, data }) + "\n\n"),
          );
      }
      const heartbeat = setInterval(() => emit("ping"), 15000);
      stop = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        req.signal.removeEventListener("abort", stop);
        socket.removeAllListeners();
        socket.disconnect();
        try {
          controller.close();
        } catch {
          /* cancelled stream */
        }
      };
      req.signal.addEventListener("abort", stop, { once: true });
      if (req.signal.aborted) return stop();
      socket.on("connect", () => {
        if (!tradeId) {
          emit("ready");
          return;
        }
        socket
          .timeout(8000)
          .emit(
            "join",
            { tradeId, after },
            (
              err: Error | null,
              reply: { history?: unknown[]; error?: number },
            ) => {
              if (closed) return;
              if (err) {
                stop();
                return;
              }
              if (reply?.error === 401) {
                emit("expired");
                stop();
                return;
              }
              emit("ready", reply?.history || []);
            },
          );
      });
      for (const event of ["trade", "notification", "unread", "message"])
        socket.on(event, (value) => emit(event, value));
      socket.on("connect_error", (err) => {
        if (err.message === "Unauthorized") emit("expired");
        stop();
      });
      socket.on("disconnect", (reason) => {
        if (reason === "io server disconnect") emit("expired");
        stop();
      });
      socket.connect();
      emit("connecting");
    },
    cancel() {
      stop();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
