import { useDialog } from "./useDialog";
import { Favorite } from "./Extras";
import { Book } from "./Exchange";
import { useEffect, useState, FormEvent } from "react";
import { X } from "lucide-react";
import { api } from "../lib/model";
import { Listing, tags, Point } from "../lib/listings";
import Location from "./Location";
export default function ListingDialog({
  item,
  owner,
  close,
  saved,
  onFavorite,
}: {
  item?: Listing;
  onFavorite?: () => void;
  owner: boolean;
  close: () => void;
  saved: (msg: string) => void;
}) {
  const ref = useDialog();
  const [mode, setMode] = useState(item ? "detail" : "edit"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  // Undefined preserves the original private point on edits. Null deliberately clears it.
  const [point, choose] = useState<(Point & { label: string }) | null>();
  const [detail, setDetail] = useState(item);
  useEffect(() => {
    if (!item || owner) return;
    const controller = new AbortController();
    api<Listing>("listings/" + item.id, undefined, controller.signal)
      .then(setDetail)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [item, owner]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!owner || busy) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "delete" && item) {
        await api("listings/" + item.id, undefined, undefined, "DELETE");
        saved("Listing deleted.");
        return;
      }
      const fields = new FormData(e.currentTarget);
      const get = (key: string) => String(fields.get(key) ?? "").trim();
      const title = get("title"),
        category = get("category"),
        description = get("description");
      if (!title || !category || !description)
        throw Error("Title, category and description are required.");
      const status =
        ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)
          ?.value || "draft";
      const body = {
        title,
        category,
        description,
        status,
        type: get("type"),
        tags: tags(get("tags")),
        meetup: point ? { lat: point.lat, lon: point.lon } : point,
      };
      await api(
        item ? "listings/" + item.id : "listings",
        body,
        undefined,
        item ? "PATCH" : "POST",
      );
      saved(status === "published" ? "Listing published." : "Draft saved.");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  const change = (mode: string) => {
    setError("");
    setMode(mode);
  };
  return (
    <dialog
      ref={ref}
      className="listing-dialog"
      aria-labelledby="listing-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h2 id="listing-title">
          {mode === "delete"
            ? "Delete listing?"
            : mode === "edit"
              ? item
                ? "Edit listing"
                : "New listing"
              : detail?.title}
        </h2>
        <button
          className="btn"
          aria-label="Close"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
      </div>
      {mode === "detail" && detail ? (
        <>
          <p className="tag text-capitalize d-inline-block">
            {detail.type} · {detail.category} · {detail.status}
          </p>
          <p style={{ whiteSpace: "pre-wrap" }}>{detail.description}</p>

          {detail.tags.length > 0 && (
            <p className="text-secondary">
              {detail.tags.map((t) => "#" + t).join(" ")}
            </p>
          )}
          <div className="inset mb-3">
            <div className="d-flex gap-2 align-items-center flex-wrap">
              <a
                className="link-primary fw-bold"
                href={"/members/" + detail.owner}
              >
                View profile
              </a>
              <span className="score">Trust score {detail.trust}/100</span>
            </div>
            <small>
              {detail.lat == null
                ? "No location"
                : "Approximate area available"}
            </small>
          </div>
          {!owner && <Favorite id={detail.id} changed={onFavorite} />}
          {!owner && detail.type === "offer" && <Book id={detail.id} />}
          {!owner && detail.type === "want" && (
            <a className="btn btn-primary" href={"/trades?want=" + detail.id}>
              Propose trade
            </a>
          )}
          {owner && (
            <>
              <button
                className="btn btn-primary"
                onClick={() => change("edit")}
              >
                Edit listing
              </button>{" "}
              <button
                className="btn text-danger"
                onClick={() => change("delete")}
              >
                Delete
              </button>
            </>
          )}
        </>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={busy} className="d-grid gap-3">
            {mode === "delete" ? (
              <>
                <p>This permanently removes “{item?.title}”.</p>
                <button className="btn btn-danger">Confirm deletion</button>
                <button type="button" onClick={() => change("detail")}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                <label>
                  Type
                  <select
                    className="form-select"
                    name="type"
                    defaultValue={item?.type}
                  >
                    <option value="offer">Offer</option>
                    <option value="want">Want</option>
                  </select>
                </label>
                <label>
                  Title
                  <input
                    className="form-control"
                    name="title"
                    required
                    maxLength={120}
                    defaultValue={item?.title}
                  />
                </label>
                <label>
                  Category
                  <input
                    className="form-control"
                    name="category"
                    required
                    maxLength={64}
                    defaultValue={item?.category}
                  />
                </label>
                <label>
                  Description
                  <textarea
                    className="form-control"
                    rows={3}
                    name="description"
                    required
                    maxLength={3000}
                    defaultValue={item?.description}
                  />
                </label>
                <label>
                  Tags (up to three, comma separated)
                  <input
                    className="form-control"
                    name="tags"
                    defaultValue={item?.tags.join(", ")}
                  />
                </label>
                <small>
                  Optional meetup. Only the approximate area is public. Accepted
                  trade partners can see the exact point.
                </small>
                <Location
                  meetup
                  member
                  value={
                    point === undefined && item?.lat != null
                      ? { lat: item.lat, lon: item.lon!, label: "Saved meetup" }
                      : point
                  }
                  choose={choose}
                />
                <div className="d-flex flex-wrap gap-2">
                  <button className="btn btn-outline-primary" value="draft">
                    Save draft
                  </button>
                  <button className="btn btn-primary" value="published">
                    Publish
                  </button>
                </div>
              </>
            )}
          </fieldset>
        </form>
      )}
      {error && (
        <div role="alert" className="alert alert-danger mt-2">
          {error}
        </div>
      )}
    </dialog>
  );
}
