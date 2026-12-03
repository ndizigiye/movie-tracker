import { SERVICES, TITLES, card, expect, test } from "./fixtures";

const { inception } = TITLES;

const searchBox = (page) => page.getByRole("searchbox", { name: "Search movies and series" });
const cards = (page) => page.getByRole("main").getByRole("listitem");
const onlyMine = (page) => page.getByRole("checkbox", { name: "Only on my services" });

test("without services it shows what is popular everywhere", async ({ page, signIn }) => {
  await signIn("/discover");

  await expect(page.getByRole("heading", { name: "Popular right now" })).toBeVisible();
  await expect(cards(page).first().getByRole("link").first()).toBeVisible();
  expect(await cards(page).count()).toBeGreaterThan(5);
  await expect(onlyMine(page)).toHaveCount(0);

  await page.getByRole("link", { name: "Choose your services to filter →" }).click();
  await expect(page).toHaveURL(/\/services$/);
});

test("with services it shows what is popular on them, until asked for everything", async ({
  page,
  backend,
  signIn,
}) => {
  backend.seed({ services: [SERVICES.netflix] });
  await signIn("/discover");

  await expect(page.getByRole("heading", { name: "Popular on your services" })).toBeVisible();
  await expect(onlyMine(page)).toBeChecked();
  // Every card carries one of the user's services.
  await expect(cards(page).first()).toContainText("Netflix");
  const total = await cards(page).count();
  await expect(cards(page).filter({ hasText: "Netflix" })).toHaveCount(total);

  await onlyMine(page).uncheck();

  await expect(page.getByRole("heading", { name: "Popular right now" })).toBeVisible();
  await expect(cards(page).first().getByRole("link").first()).toBeVisible();
});

test("browsing can be narrowed to series or movies", async ({ page, signIn }) => {
  await signIn("/discover");
  await expect(cards(page).first().getByRole("link").first()).toBeVisible();

  for (const [button, type, label] of [
    ["Series", "tv", "Series"],
    ["Movies", "movie", "Movie"],
  ]) {
    const loaded = page.waitForResponse((res) => res.url().includes(`/api/discover?`) && res.url().includes(`type=${type}`));
    await page.getByRole("button", { name: button, exact: true }).click();
    await loaded;

    await expect(cards(page).first().getByRole("link").first()).toBeVisible();
    const total = await cards(page).count();
    expect(total).toBeGreaterThan(0);
    await expect(cards(page).filter({ hasText: `· ${label}` })).toHaveCount(total);
  }
});

test("searching finds a title, which can be added to the list and removed again", async ({
  page,
  backend,
  signIn,
}) => {
  await signIn("/discover");
  await searchBox(page).fill("inception");

  await expect(page.getByRole("heading", { name: "Results for “inception”" })).toBeVisible();
  const result = card(page, inception);
  await expect(result).toContainText("2010 · Movie");

  const add = result.getByRole("button", { name: "Add Inception to your list" });
  await expect(add).toHaveAttribute("aria-pressed", "false");
  await add.click();

  const remove = result.getByRole("button", { name: "Remove Inception from your list" });
  await expect(remove).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => backend.item(inception))
    .toMatchObject({ title: "Inception", year: 2010, user_id: expect.any(String) });

  // It is on the watchlist now.
  await page.getByRole("link", { name: "Watchlist" }).click();
  await expect(page.getByRole("button", { name: "To watch 1" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Inception" })).toBeVisible();

  // And the card still knows, coming back to the same search.
  await page.goBack();
  await expect(searchBox(page)).toHaveValue("inception");
  await remove.click();
  await expect(add).toBeVisible();
  await expect.poll(() => backend.item(inception)).toBeUndefined();
});

test("a title already on the list is marked as such in the results", async ({
  page,
  backend,
  signIn,
}) => {
  backend.seed({ items: [{ ...inception, status: "watched", watched_at: "2026-05-01T20:00:00Z" }] });
  await signIn("/discover");
  await searchBox(page).fill("inception");

  const result = card(page, inception);
  await expect(result.getByRole("button", { name: "Remove Inception from your list" })).toBeVisible();
  await expect(result).toContainText("Watched");
});

test("a search with no matches says so", async ({ page, signIn }) => {
  await signIn("/discover");
  await searchBox(page).fill("zzqqxxyy no such title");

  await expect(page.getByRole("heading", { name: /^Results for/ })).toBeVisible();
  await expect(page.getByText("Nothing found.")).toBeVisible();
  await expect(cards(page)).toHaveCount(0);

  // Clearing the search goes back to browsing.
  await searchBox(page).fill("");
  await expect(page.getByRole("heading", { name: "Popular right now" })).toBeVisible();
});

test("a search limited to the user's services explains an empty result", async ({
  page,
  backend,
  signIn,
}) => {
  backend.seed({ services: [SERVICES.netflix] });
  // One match, and it is not on Netflix.
  await page.route("**/api/search?*", (route) =>
    route.fulfill({
      json: {
        source: "tmdb",
        results: [
          {
            id: 238,
            mediaType: "movie",
            title: "The Godfather",
            year: 1972,
            posterPath: null,
            overview: "",
            rating: 8.7,
            providerIds: [SERVICES.primeVideo],
          },
        ],
      },
    }),
  );
  await signIn("/discover");
  await searchBox(page).fill("the godfather");

  await expect(
    page.getByText("No matches on your services. Untick “Only on my services” to search everywhere."),
  ).toBeVisible();

  await onlyMine(page).uncheck();

  await expect(card(page, TITLES.godfather)).toContainText("1972 · Movie · ★ 8.7");
  await expect(card(page, TITLES.godfather)).toContainText("Amazon Prime Video");
});

test("a card opens the title's page", async ({ page, signIn }) => {
  await signIn("/discover");
  await searchBox(page).fill("inception");
  await card(page, inception).getByRole("link", { name: "Inception", exact: true }).click();

  await expect(page).toHaveURL(/\/title\/movie\/27205$/);
  await expect(page.getByRole("heading", { name: "Inception", level: 1 })).toBeVisible();
});
