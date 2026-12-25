import { useEffect, useState, useRef } from "react";
import { RotateCcw, ZoomIn, ZoomOut, Orbit } from "lucide-react";
import { api, initials } from "../lib/model";
type Graph = {
  nodes: { id: string; name: string; score: number }[];
  edges: { a: string; b: string; weight: number }[];
};
function shortest(g: Graph, me: string, target: string) {
  const paths = new Map([[me, [me]]]);
  for (const [id, path] of paths) {
    if (id === target) return path;
    for (const e of g.edges)
      if (e.a === id && !paths.has(e.b)) paths.set(e.b, [...path, e.b]);
  }
  return [];
}
export default function TrustSpace({
  me,
  choose,
}: {
  me: string;
  choose: (id: string) => void;
}) {
  const [g, set] = useState<Graph>(),
    [error, fail] = useState(""),
    [selected, select] = useState(me);
  const [[yaw, pitch, zoom], view] = useState([0, 0, 1]);
  const drag = useRef<number[] | null>(null);
  useEffect(() => {
    api<Graph>("community/graph")
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  if (!g)
    return (
      <p className="mt-3" role={error ? "alert" : "status"}>
        {error || "Loading connections…"}
      </p>
    );
  const rest = g.nodes
    .filter((x) => x.id !== me)
    .sort((a, b) => a.id.localeCompare(b.id));
  const points = g.nodes
    .map((n) => {
      const i = rest.indexOf(n),
        a = i * 2.399963,
        y = i < 0 ? 0 : 1 - (2 * (i + 0.5)) / rest.length,
        r = i < 0 ? 0 : Math.sqrt(1 - y * y);
      const x = r * Math.sin(a + yaw),
        z = r * Math.cos(a + yaw);
      const depth = z * Math.cos(pitch) + y * Math.sin(pitch),
        scale = (zoom * 3) / (3 - depth);
      return {
        ...n,
        x: 340 + x * 235 * scale,
        y: 190 + (y * Math.cos(pitch) - z * Math.sin(pitch)) * 143 * scale,
        depth,
        size: 19 * scale,
      };
    })
    .sort((a, b) => a.depth - b.depth);
  const byId = new Map(points.map((p) => [p.id, p])),
    target = byId.get(selected);
  const path = shortest(g, me, selected);
  return (
    <section className="card network-view my-4 p-3 p-md-4">
      <div className="d-flex gap-2 align-items-center flex-wrap">
        <h2 className="me-auto">
          <Orbit /> 3D trust network
        </h2>
        <button
          aria-label="Zoom out"
          onClick={() => view([yaw, pitch, Math.max(0.5, zoom - 0.15)])}
        >
          <ZoomOut />
        </button>
        <button
          aria-label="Zoom in"
          onClick={() => view([yaw, pitch, Math.min(2, zoom + 0.15)])}
        >
          <ZoomIn />
        </button>
        <button aria-label="Reset rotation" onClick={() => view([0, 0, 1])}>
          <RotateCcw />
        </button>
      </div>
      <div className="row g-3 mt-1">
        <div className="col-lg-8">
          <svg
            className="space"
            viewBox="0 0 680 380"
            aria-label="Drag to rotate the trust network"
            onPointerDown={(e) => {
              if ((e.target as Element).closest("g")) return;
              drag.current = [e.clientX, e.clientY, yaw, pitch];
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (drag.current) {
                const [x, y, a, b] = drag.current;
                view([
                  a + (e.clientX - x) / 100,
                  b - (e.clientY - y) / 100,
                  zoom,
                ]);
              }
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            {g.edges.map((e) => {
              const a = byId.get(e.a)!,
                b = byId.get(e.b)!,
                active = path.some((v, i) => v === e.a && path[i + 1] === e.b);
              const angle = Math.atan2(b.y - a.y, b.x - a.x),
                len = Math.hypot(a.x - b.x, a.y - b.y) - b.size - 3;
              return (
                <g
                  key={e.a + e.b}
                  transform={`translate(${a.x} ${a.y}) rotate(${(angle * 180) / Math.PI})`}
                  fill={active ? "var(--warm)" : "var(--graph-link)"}
                  opacity={active ? 1 : 0.65}
                >
                  <rect
                    y="1"
                    width={Math.max(0, len)}
                    height={active ? 3 : 1.5}
                  />
                  <path d={`M${len} 2l-9 -5v10z`} />
                </g>
              );
            })}
            {points.map((p) => (
              <g
                tabIndex={0}
                role="button"
                aria-label={"Inspect " + p.name}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") select(p.id);
                }}
                key={p.id}
                transform={`translate(${p.x} ${p.y})`}
                onClick={() => select(p.id)}
                style={{ cursor: "pointer" }}
              >
                <circle
                  r={p.size}
                  fill={
                    p.id === selected
                      ? "var(--node-selected)"
                      : p.id === me
                        ? "var(--warm)"
                        : "var(--node)"
                  }
                  stroke="var(--graph)"
                  strokeWidth="3"
                />
                <text
                  fill="var(--navy)"
                  textAnchor="middle"
                  y="5"
                  fontSize={Math.min(14, p.size * 0.8)}
                  fontWeight="bold"
                >
                  {p.id === me ? "Me" : initials(p.name)}
                </text>
                <title>
                  {p.name} · {p.score}
                </title>
              </g>
            ))}
          </svg>
        </div>
        <div className="col-lg-4">
          <small>
            Neo4j · Drag to rotate. Arrows point to the member receiving a
            vouch.
          </small>
          <select
            className="form-select my-3"
            aria-label="Inspect member"
            value={selected}
            onChange={(e) => select(e.target.value)}
          >
            {points.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {target && (
            <>
              <h3>
                {target.name} · {target.score}/100
              </h3>
              <p>
                {g.edges.filter((e) => e.b === selected).length} incoming
                connections
              </p>
              <p>
                {path.length
                  ? path
                      .map((id) => (id === me ? "You" : byId.get(id)?.name))
                      .join(" → ")
                  : "No directed path from you."}
              </p>
              <a
                className="btn btn-primary btn-sm me-2"
                href={"/members/" + selected}
              >
                Profile
              </a>
              <button
                className="btn btn-sm btn-outline-primary"
                onClick={() => choose(selected)}
              >
                Trust details
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
