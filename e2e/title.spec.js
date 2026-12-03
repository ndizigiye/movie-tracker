import { SERVICES, TITLES, expect, test } from "./fixtures";

const { inception, breakingBad } = TITLES;

test("a movie's page shows its details and where to watch it", async ({ page, signIn }) => {
  await signIn("/title/movie/27205");

  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Inception", level: 1 })).toBeVisible();
  await expect(main).toContainText(/2010 · Movie · 2h 28m · ★ \d\.\d/);
  await expect(main).toContainText("Science Fiction");
  await expect(main.getByRole("heading", { name: /^Where to watch in Netherlands/ })).toBeVisible();
  await expect(main.getByRole("link", { name: "All viewing options →" })).toHaveAttribute(
    "href",
    /themoviedb\.org\/movie\/27205/,
  );
  await expect(main.getByRole("button", { name: "Add to my list" })).toBeVisible();
});

test("a series' page shows its seasons", async ({ page, signIn }) => {
  await signIn("/title/tv/1396");

  await expect(page.getByRole("heading", { name: "Breaking Bad", level: 1 })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("2008 · Series · 5 seasons");
});

test("where to watch follows the user's country and services", async ({ page, backend, signIn }) => {
  backend.seed({ region: "US", services: [SERVICES.netflix] });
  // Fixed offers: streaming on Netflix, to rent on Prime Video.
  await page.route("**/api/title/movie/27205?*", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.title.offers = {
      stream: [{ id: SERVICES.netflix, name: "Netflix", logoPath: null }],
      rent: [{ id: SERVICES.primeVideo, name: "Amazon Prime Video", logoPath: null }],
      buy: [],
    };
    await route.fulfill({ response, json: body });
  });
  const requested = page.waitForRequest((req) => req.url().includes("/api/title/movie/27205?") && req.url().includes("region=US"));
  await signIn("/title/movie/27205");
  await requested;

  const offers = page
    .locator("section:visible")
    .filter({ has: page.getByRole("heading", { name: /^Where to watch in United States/ }) });
  await expect(offers.getByRole("heading")).toContainText("On your services");
  await expect(offers).toContainText("Stream");
  await expect(offers).toContainText("Netflix");
  await expect(offers).toContainText("Rent");
  await expect(offers).toContainText("Amazon Prime Video");
  await expect(offers).not.toContainText("Buy");
});

test("a title can be added, favourited, marked as watched and removed", async ({
  page,
  backend,
  signIn,
}) => {
  await signIn("/title/movie/27205");
  const button = (name) => page.getByRole("button", { name, exact: true });

  await button("Add to my list").click();
  await expect(button("Mark as watched")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => backend.item(inception)).toMatchObject({ status: "to_watch", favourite: false });

  await button("Favourite").click();
  await expect(button("Favourite")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => backend.item(inception).favourite).toBe(true);

  await button("Mark as watched").click();
  await expect(button("Watched")).toHaveAttribute("aria-pressed", "true");
  await expect(button("Favourite")).toHaveCount(0);
  await expect.poll(() => backend.item(inception).status).toBe("watched");

  // Not watched after all: it is a favourite to-watch title again.
  await button("Watched").click();
  await expect(button("Favourite")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => backend.item(inception)).toMatchObject({ status: "to_watch", watched_at: null });

  await button("Remove from my list").click();
  await expect(button("Add to my list")).toBeVisible();
  await expect.poll(() => backend.item(inception)).toBeUndefined();
});

test("a title on the watchlist shows its state, and changes show on the watchlist", async ({
  page,
  backend,
  signIn,
}) => {
  backend.seed({ items: [breakingBad] });
  await signIn("/title/tv/1396");

  await expect(page.getByRole("button", { name: "Add to my list" })).toHaveCount(0);
  await page.getByRole("button", { name: "Mark as watched" }).click();
  await expect(page.getByRole("button", { name: "Watched", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Watchlist" }).click();

  await expect(page.getByRole("button", { name: "To watch 0" })).toBeVisible();
  await page.getByRole("button", { name: "Watched 1" }).click();
  await expect(page.getByRole("link", { name: "Breaking Bad" })).toBeVisible();
});

test("a trailer plays in the page once asked for", async ({ page, signIn }) => {
  await signIn("/title/movie/27205");
  await expect(page.getByRole("heading", { name: /^Trailers?$/ })).toBeVisible();
  // Nothing is loaded from the player until the visitor presses play.
  await expect(page.locator("iframe")).toHaveCount(0);

  await page.getByRole("button", { name: /^Play trailer:/ }).click();

  const player = page.locator("iframe");
  await expect(player).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]+\?autoplay=1/);
  await expect(player).toHaveAttribute("title", /Inception$/);
  const videoId = new URL(await player.getAttribute("src")).pathname.split("/").pop();
  await expect(page.getByRole("link", { name: "Watch on YouTube →" })).toHaveAttribute(
    "href",
    `https://www.youtube.com/watch?v=${videoId}`,
  );
});

test.describe("a title that does not exist", () => {
  for (const path of ["/title/movie/999999999", "/title/podcast/1", "/title/tv/not-a-number"]) {
    test(`${path} says so and offers a way back`, async ({ page, signIn }) => {
      await signIn(path);

      await expect(page.getByText("That title could not be found.")).toBeVisible();
      await page.getByRole("link", { name: "Back to Discover" }).click();
      await expect(page).toHaveURL(/\/discover$/);
      await expect(page.getByRole("heading", { name: "Discover", level: 1 })).toBeVisible();
    });
  }
});
