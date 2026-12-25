import { useState, useEffect } from "react";
import { Award, Star } from "lucide-react";
import { api } from "../lib/model";
export type ProfileInfo = {
  photo: string;
  experience: string;
  portfolio: string;
  credentials: string;
  interests: string;
  reviews: { name: string; feedback: string; stars: number }[];
  badges: { title: string; count: number; target: number }[];
};
export function Badges({ p }: { p: ProfileInfo }) {
  return (
    <div className="row g-2 mt-1">
      {p.badges.map((b) => (
        <div className="col-md-4 col-6" key={b.title}>
          <div
            className={"achievement " + (b.count >= b.target ? "earned" : "")}
          >
            <Award size={22} />
            <b>{b.title}</b>
            <small>
              {b.count >= b.target ? "Unlocked" : b.count + " / " + b.target}
            </small>
          </div>
        </div>
      ))}
    </div>
  );
}
async function avatar(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 6000000
  )
    throw Error("Choose a JPG, PNG or WebP up to 6 MB.");
  const img = await createImageBitmap(file),
    c = document.createElement("canvas");
  c.width = c.height = 200;
  const size = Math.min(img.width, img.height);
  c.getContext("2d")!.drawImage(
    img,
    (img.width - size) / 2,
    (img.height - size) / 2,
    size,
    size,
    0,
    0,
    200,
    200,
  );
  img.close();
  return c.toDataURL("image/jpeg", 0.78);
}
export function Portfolio({
  id,
  edit = false,
}: {
  id: string;
  edit?: boolean;
}) {
  const [p, set] = useState<ProfileInfo>(),
    [msg, say] = useState(""),
    [photo, show] = useState(""),
    [canReport, allow] = useState(false);
  useEffect(() => {
    api<ProfileInfo>("community/profile/" + id)
      .then((x) => {
        set(x);
        show(x.photo || "");
      })
      .catch((e) => say(e.message));
    if (!edit)
      api<{ id: string } | null>("session")
        .then((s) => allow(!!s && s.id !== id))
        .catch(() => {});
  }, [id, edit]);
  if (!p) return <p>{msg}</p>;
  return (
    <section className="card p-3 p-md-4 my-4">
      <div className="d-flex gap-3 align-items-center">
        {photo && edit && (
          <img
            width="84"
            height="84"
            className="rounded-circle"
            alt="Profile"
            src={photo}
          />
        )}
        <h2>Skills & experience</h2>
      </div>
      {edit ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            f.delete("image");
            try {
              await api("community/profile", {
                ...Object.fromEntries(f),
                photo,
              });
              say("Public details saved.");
            } catch (e) {
              say((e as Error).message);
            }
          }}
        >
          <label className="mt-3 w-100">
            Profile picture
            <input
              className="form-control"
              name="image"
              type="file"
              accept="image/png,image/webp,image/jpeg"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file)
                  try {
                    show(await avatar(file));
                    say("");
                  } catch (e) {
                    say((e as Error).message);
                  }
              }}
            />
          </label>
          {photo && (
            <button type="button" onClick={() => show("")}>
              Remove picture
            </button>
          )}
          {(
            ["interests", "experience", "credentials", "portfolio"] as const
          ).map((key, i) => (
            <label key={key} className="mt-3 w-100">
              {
                [
                  "Learning interests (comma separated)",
                  "Experience",
                  "Certifications",
                  "Portfolio URL (https)",
                ][i]
              }
              <input
                name={key}
                className="form-control"
                type={i === 3 ? "url" : "text"}
                maxLength={[200, 400, 300, 300][i]}
                defaultValue={p[key] || ""}
              />
            </label>
          ))}
          <small>
            These details are public. Interests guide your AI matches.
          </small>
          <br />
          <button className="btn btn-primary mt-3">Save public details</button>
        </form>
      ) : (
        <>
          {p.experience && <p className="mt-3">{p.experience}</p>}
          {p.credentials && <p>Certifications · {p.credentials}</p>}
          {p.interests && <p>Learning · {p.interests}</p>}
          {p.portfolio && (
            <a href={p.portfolio} target="_blank" rel="noreferrer">
              View portfolio ↗
            </a>
          )}
          <h3 className="mt-4">Achievements</h3>
          <Badges p={p} />
          <h3 className="mt-4">
            Reviews{" "}
            {p.reviews.length > 0 &&
              "· " +
                (
                  p.reviews.reduce((a, b) => a + b.stars, 0) / p.reviews.length
                ).toFixed(1) +
                " / 5"}
          </h3>
          {!p.reviews.length && (
            <p className="mb-0 text-secondary">No reviews yet.</p>
          )}
          {p.reviews.map((review, i) => (
            <div key={i} className="border-top py-2">
              <b>
                {review.name} · <Star size={15} fill="#ffd26c" /> {review.stars}
              </b>
              <div>{review.feedback}</div>
            </div>
          ))}
          {canReport && (
            <details className="mt-3">
              <summary>Report member</summary>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await api("community/report/" + id, {
                      reason: new FormData(e.currentTarget).get("reason"),
                    });
                    allow(false);
                    say("Report sent to the local administrator.");
                  } catch (e) {
                    say((e as Error).message);
                  }
                }}
              >
                <textarea
                  className="form-control my-2"
                  name="reason"
                  aria-label="Report reason"
                  maxLength={500}
                  required
                />
                <button className="btn btn-outline-danger">Send report</button>
              </form>
            </details>
          )}
        </>
      )}
      {msg && (
        <p role="status" className="mt-2">
          {msg}
        </p>
      )}
    </section>
  );
}

export function Portrait({ id, fallback }: { id: string; fallback: string }) {
  const [photo, set] = useState("");
  useEffect(() => {
    const c = new AbortController();
    api<ProfileInfo>("community/profile/" + id, undefined, c.signal)
      .then((x) => set(x.photo || ""))
      .catch(() => {});
    return () => c.abort();
  }, [id]);
  return photo ? (
    <img
      alt="Profile picture"
      src={photo}
      className="rounded-circle w-100 h-100"
    />
  ) : (
    <>{fallback}</>
  );
}
