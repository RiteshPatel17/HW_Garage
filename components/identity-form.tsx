"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkUsername, saveAvatar, saveUsername } from "@/app/(app)/actions";
import { AVATAR_CARS, AVATAR_COLOURS, DEFAULT_AVATAR, parseAvatar } from "@/lib/avatars";
import { USERNAME_CHANGE_DAYS, USERNAME_MAX, normalizeUsername } from "@/lib/username";
import { CarAvatar } from "./car-avatar";

type Check = { state: "idle" | "checking" | "ok" | "bad"; message?: string };

// Pick an @username and a car avatar. "welcome": first sign-in, then on to the dashboard.
// "profile": change them later (username once every 30 days).
export function IdentityForm({
  mode,
  username,
  avatar,
  googlePhoto,
  ideas = [],
  changeAfter,
}: {
  mode: "welcome" | "profile";
  username: string | null;
  avatar: string | null;
  googlePhoto: string | null;
  ideas?: string[];
  changeAfter?: string | null; // ISO date the username can change again, if it's still locked
}) {
  const router = useRouter();
  const [name, setName] = useState(username ?? "");
  const [check, setCheck] = useState<Check>({ state: "idle" });
  // A car avatar, or "photo" for the Google picture
  const [pick, setPick] = useState(avatar ?? (mode === "welcome" || !googlePhoto ? DEFAULT_AVATAR : "photo"));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, startSaving] = useTransition();
  const latest = useRef("");

  const locked = mode === "profile" && !!changeAfter && new Date(changeAfter) > new Date();
  const changed = name !== (username ?? "");
  const car = parseAvatar(pick)?.car ?? AVATAR_CARS[0];
  const colour = parseAvatar(pick)?.colour ?? AVATAR_COLOURS[0];

  // Check the name a moment after typing stops
  useEffect(() => {
    if (!changed || !name) return;
    latest.current = name;
    const timer = setTimeout(async () => {
      setCheck({ state: "checking" });
      const result = await checkUsername(name);
      if (latest.current !== name) return;
      setCheck(result.ok ? { state: "ok" } : { state: "bad", message: result.message });
    }, 350);
    return () => clearTimeout(timer);
  }, [name, changed]);

  function type(raw: string) {
    setName(normalizeUsername(raw));
    setSaved(false);
    setError(null);
    setCheck({ state: "idle" });
  }

  function choose(value: string) {
    setPick(value);
    setSaved(false);
  }

  function save() {
    setError(null);
    startSaving(async () => {
      if (changed || !username) {
        const r = await saveUsername(name);
        if (!r.ok) return setError(r.error ?? "Couldn't save.");
      }
      const wanted = pick === "photo" ? null : pick;
      if (wanted !== avatar) {
        const r = await saveAvatar(wanted);
        if (!r.ok) return setError(r.error ?? "Couldn't save.");
      }
      if (mode === "welcome") router.replace("/dashboard");
      else {
        setSaved(true);
        router.refresh();
      }
    });
  }

  const canSave = !!name && (!changed || check.state === "ok") && !saving && !(locked && changed);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) save();
      }}
      className="space-y-6"
    >
      {/* Username */}
      <div>
        <label htmlFor="username" className="label">
          Username
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-subtle">@</span>
          <input
            id="username"
            className="field pl-7 pr-10"
            value={name}
            onChange={(e) => type(e.target.value)}
            maxLength={USERNAME_MAX}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="your_name"
            disabled={locked}
            aria-invalid={check.state === "bad" || undefined}
            aria-describedby="username-help"
          />
          <span className="absolute inset-y-0 right-3 flex items-center" aria-hidden="true">
            {check.state === "checking" && (
              <span className="size-4 animate-spin rounded-full border-2 border-subtle border-t-transparent motion-reduce:animate-none" />
            )}
            {check.state === "ok" && <span className="text-ok">✓</span>}
          </span>
        </div>
        <p id="username-help" className="mt-1.5 text-sm" aria-live="polite">
          {check.state === "bad" ? (
            <span className="text-danger">{check.message}</span>
          ) : check.state === "ok" ? (
            <span className="text-ok">@{name} is yours if you want it.</span>
          ) : locked ? (
            <span className="text-muted">
              You can change it again on{" "}
              {new Date(changeAfter!).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}.
            </span>
          ) : (
            <span className="text-muted">
              How friends find you. Letters, numbers and _. You can change it once every {USERNAME_CHANGE_DAYS} days.
            </span>
          )}
        </p>
        {mode === "welcome" && ideas.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {ideas.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => type(idea)}
                className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                  name === idea ? "border-accent bg-accent-soft text-fg" : "border-line text-muted hover:bg-raised hover:text-fg"
                }`}
              >
                @{idea}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Avatar */}
      <fieldset>
        <legend className="label">Avatar</legend>
        <div className="flex items-center gap-4">
          {pick === "photo" && googlePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element -- Google avatar URL
            <img src={googlePhoto} alt="" width={72} height={72} referrerPolicy="no-referrer" className="size-18 rounded-full" />
          ) : (
            <CarAvatar value={`${car.id}.${colour.id}`} size={72} className="anim-pop-in" key={pick} />
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold">{name ? `@${name}` : "@your_name"}</p>
            <p className="text-sm text-muted">{pick === "photo" ? "Your Google photo" : `${colour.label} ${car.label.toLowerCase()}`}</p>
          </div>
        </div>

        <p className="mb-2 mt-4 text-sm text-muted">Car</p>
        <div className="flex flex-wrap gap-2">
          {AVATAR_CARS.map((c) => {
            const value = `${c.id}.${colour.id}`;
            const on = pick === value;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => choose(value)}
                aria-pressed={on}
                aria-label={c.label}
                title={c.label}
                className={`rounded-full p-0.5 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent ${
                  on ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""
                }`}
              >
                <CarAvatar value={value} size={48} />
              </button>
            );
          })}
        </div>

        <p className="mb-2 mt-4 text-sm text-muted">Colour</p>
        <div className="flex flex-wrap gap-2">
          {AVATAR_COLOURS.map((col) => {
            const on = pick !== "photo" && colour.id === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => choose(`${car.id}.${col.id}`)}
                aria-pressed={on}
                aria-label={col.label}
                title={col.label}
                className={`size-9 rounded-full border border-line transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-accent ${
                  on ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""
                }`}
                style={{ background: col.paint }}
              />
            );
          })}
          {googlePhoto && (
            <button
              type="button"
              onClick={() => choose("photo")}
              aria-pressed={pick === "photo"}
              className={`ml-1 h-9 rounded-full border px-3 text-sm transition-colors ${
                pick === "photo" ? "border-accent bg-accent-soft text-fg" : "border-line text-muted hover:bg-raised hover:text-fg"
              }`}
            >
              Use Google photo
            </button>
          )}
        </div>
      </fieldset>

      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={!canSave} aria-busy={saving || undefined}>
          {saving ? "Saving…" : mode === "welcome" ? "Start my garage" : "Save"}
        </button>
        {saved && (
          <span className="text-sm text-ok" role="status">
            Saved
          </span>
        )}
      </div>
    </form>
  );
}
