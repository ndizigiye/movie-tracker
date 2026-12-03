import { test as base, expect } from "@playwright/test";

export { expect };

/** The one account the fake backend knows. */
export const USER = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "e2e@example.com",
  password: "correct-horse-battery",
};

/** TMDB ids of streaming services, as the app stores them. */
export const SERVICES = { netflix: 8, primeVideo: 119, disneyPlus: 337 };

/** Well-known titles, with their real TMDB ids, to put on a watchlist. */
export const TITLES = {
  inception: { tmdb_id: 27205, media_type: "movie", title: "Inception", year: 2010 },
  godfather: { tmdb_id: 238, media_type: "movie", title: "The Godfather", year: 1972 },
  breakingBad: { tmdb_id: 1396, media_type: "tv", title: "Breaking Bad", year: 2008 },
};

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
  "access-control-expose-headers": "*",
};

const base64url = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

/**
 * Stands in for Supabase: answers the auth and database requests the app makes
 * from the browser, and keeps one user's profile and watchlist in memory.
 * Every test gets its own, so tests cannot affect each other or real data.
 */
class FakeSupabase {
  /** The stored `profiles` row, or null for a user who has never saved settings. */
  profile = null;
  /** The stored `watchlist_items` rows. */
  items = [];
  /** Every request received, as { method, path, body }. */
  requests = [];
  /** Whether the project offers Google sign-in. */
  googleEnabled = true;
  /** How many of the next database writes should fail. */
  failingWrites = 0;

  /**
   * Gives the user saved settings and a watchlist before they sign in.
   * `items` are listed newest first, like the app shows them.
   */
  seed({ region = "NL", services = [], items = [] } = {}) {
    this.profile = { region, provider_ids: services };
    const newest = Date.parse("2026-06-01T12:00:00Z");
    this.items = items.map((item, index) => ({
      user_id: USER.id,
      poster_path: null,
      status: "to_watch",
      favourite: false,
      added_at: new Date(newest - index * 60_000).toISOString(),
      watched_at: null,
      ...item,
    }));
  }

  /** The stored watchlist row for a title, if it is on the list. */
  item({ tmdb_id, media_type }) {
    return this.items.find((row) => row.tmdb_id === tmdb_id && row.media_type === media_type);
  }

  /** Requests received for one endpoint, e.g. `requestsTo("POST", "/auth/v1/token")`. */
  requestsTo(method, path) {
    return this.requests.filter((r) => r.method === method && r.path.endsWith(path));
  }

  async install(context) {
    await context.route(/\/(auth|rest)\/v1\//, (route) => this.#handle(route));
  }

  #user() {
    return {
      id: USER.id,
      aud: "authenticated",
      role: "authenticated",
      email: USER.email,
      email_confirmed_at: "2026-01-01T00:00:00Z",
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: {},
      identities: [],
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };
  }

  #session() {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    const claims = { sub: USER.id, email: USER.email, role: "authenticated", aud: "authenticated", exp: expiresAt };
    return {
      access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url(claims)}.signature`,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: expiresAt,
      refresh_token: "fake-refresh-token",
      user: this.#user(),
    };
  }

  async #handle(route) {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const path = url.pathname;
    const body = method === "GET" || method === "OPTIONS" ? null : safeJson(request);

    const json = (status, payload) =>
      route.fulfill({
        status,
        headers: { ...CORS, "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
    const empty = (status) => route.fulfill({ status, headers: CORS });

    if (method === "OPTIONS") return empty(204);
    this.requests.push({ method, path, body });

    // --- Auth -----------------------------------------------------------
    if (path.endsWith("/auth/v1/settings")) {
      return json(200, {
        external: { email: true, google: this.googleEnabled },
        disable_signup: false,
        mailer_autoconfirm: false,
      });
    }
    if (path.endsWith("/auth/v1/token")) {
      const passwordSignIn = url.searchParams.get("grant_type") === "password";
      if (passwordSignIn && (body?.email !== USER.email || body?.password !== USER.password)) {
        return json(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      return json(200, this.#session());
    }
    if (path.endsWith("/auth/v1/signup")) {
      // Like the real project: the address has to be confirmed, so no session yet.
      return json(200, { ...this.#user(), email: body?.email, confirmation_sent_at: new Date().toISOString() });
    }
    if (path.endsWith("/auth/v1/user")) return json(200, this.#user());
    if (path.endsWith("/auth/v1/logout")) return empty(204);
    if (path.endsWith("/auth/v1/authorize")) {
      // Where the browser is sent for Google sign-in; the real one redirects to Google.
      return route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Fake sign-in provider</h1>" });
    }

    // --- Database -------------------------------------------------------
    if (method !== "GET" && this.failingWrites > 0) {
      this.failingWrites -= 1;
      return json(500, { code: "XX000", message: "simulated database failure" });
    }

    if (path.endsWith("/rest/v1/profiles")) {
      if (method === "GET") {
        const wantsOneRow = (request.headers()["accept"] ?? "").includes("vnd.pgrst.object");
        if (!wantsOneRow) return json(200, this.profile ? [this.profile] : []);
        return this.profile
          ? json(200, this.profile)
          : json(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" });
      }
      this.profile = { region: body.region, provider_ids: body.provider_ids };
      return empty(201);
    }

    if (path.endsWith("/rest/v1/watchlist_items")) {
      // Filters arrive as ?media_type=eq.movie&tmdb_id=eq.27205
      const matches = (row) =>
        ["media_type", "tmdb_id"].every((column) => {
          const filter = url.searchParams.get(column);
          return !filter || String(row[column]) === filter.replace(/^eq\./, "");
        });

      if (method === "GET") {
        return json(200, [...this.items].sort((a, b) => b.added_at.localeCompare(a.added_at)));
      }
      if (method === "POST") {
        if (this.item(body)) return json(409, { code: "23505", message: "duplicate key value" });
        this.items.push({
          status: "to_watch",
          favourite: false,
          added_at: new Date().toISOString(),
          watched_at: null,
          ...body,
        });
        return empty(201);
      }
      if (method === "PATCH") {
        this.items.filter(matches).forEach((row) => Object.assign(row, body));
        return empty(204);
      }
      if (method === "DELETE") {
        this.items = this.items.filter((row) => !matches(row));
        return empty(204);
      }
    }

    return json(404, { message: `FakeSupabase has no answer for ${method} ${path}` });
  }
}

function safeJson(request) {
  try {
    return request.postDataJSON();
  } catch {
    return null;
  }
}

export const test = base.extend({
  /** The fake Supabase behind this test's browser. Seed it before signing in. */
  backend: [
    async ({ context }, provide) => {
      const backend = new FakeSupabase();
      await backend.install(context);
      // Trailers come from YouTube; the tests only check that the player is asked for.
      await context.route(/^https:\/\/([\w-]+\.)?(youtube(-nocookie)?\.com|ytimg\.com)\//, (route) =>
        route.fulfill({ status: 200, contentType: "text/html", body: "" }),
      );
      await provide(backend);
    },
    { auto: true },
  ],

  /** Opens `path` and signs in through the form, as a visitor would. */
  signIn: async ({ page }, provide) => {
    await provide(async (path = "/") => {
      await page.goto(path);
      await page.getByLabel("Email").fill(USER.email);
      await page.getByLabel("Password").fill(USER.password);
      await submitButton(page).click();
      await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    });
  },
});

/** The sign-in form's submit button ("Sign in" or "Create account", by mode). */
export const submitButton = (page) => page.locator('form button[type="submit"]');

/**
 * Fixes which services stream which titles, e.g. `{ "movie:27205": [8] }`.
 * Real availability changes from week to week; tests about how the watchlist
 * is split need it to hold still.
 */
export async function stubAvailability(page, availability) {
  await page.route("**/api/availability?*", (route) =>
    route.fulfill({ json: { source: "tmdb", availability } }),
  );
}

/** A watchlist section ("Ready to watch", "Watched", …) by its heading. */
export const section = (page, name) =>
  page.locator("section:visible").filter({ has: page.getByRole("heading", { name }) });

/** A Discover card, found by the title it links to, since titles are not unique. */
export const card = (page, { media_type, tmdb_id }) =>
  page
    .getByRole("listitem")
    .filter({ has: page.locator(`a[href="/title/${media_type}/${tmdb_id}"]`) });
