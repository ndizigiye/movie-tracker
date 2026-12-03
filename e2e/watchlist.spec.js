import { SERVICES, TITLES, expect, section, stubAvailability, test } from "./fixtures";

const { inception, godfather, breakingBad } = TITLES;

/** Inception and Breaking Bad are on Netflix; The Godfather is only on Prime Video. */
const AVAILABILITY = {
  "movie:27205": [SERVICES.netflix, SERVICES.primeVideo],
  "tv:1396": [SERVICES.netflix],
  "movie:238": [SERVICES.primeVideo],
};

test("a new user sees an empty list and is pointed to their services", async ({ page, signIn }) => {
  await signIn();

  await expect(page.getByText("Your list, matched to your services in Netherlands.")).toBeVisible();
  await expect(page.getByRole("button", { name: "To watch 0" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Watched 0" })).toBeVisible();
  await expect(
    page.getByText("Nothing on your list yet. Find something to watch in Discover."),
  ).toBeVisible();

  await page.getByRole("link", { name: "Choose services →" }).click();
  await expect(page).toHaveURL(/\/services$/);
  await expect(page.getByRole("heading", { name: "My services" })).toBeVisible();
});

test("“Add titles” leads to Discover", async ({ page, signIn }) => {
  await signIn();
  await page.getByRole("link", { name: "Add titles" }).click();

  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.getByRole("heading", { name: "Discover", level: 1 })).toBeVisible();
});

test.describe("with titles and Netflix", () => {
  test.beforeEach(async ({ page, backend, signIn }) => {
    backend.seed({ services: [SERVICES.netflix], items: [inception, breakingBad, godfather] });
    await stubAvailability(page, AVAILABILITY);
    await signIn();
    await expect(page.getByRole("heading", { name: "Ready to watch" })).toBeVisible();
  });

  test("the list is split into what is on the user's services and what is not", async ({ page }) => {
    await expect(page.getByRole("link", { name: "Choose services →" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "To watch 3" })).toBeVisible();

    const ready = section(page, "Ready to watch");
    await expect(ready.getByRole("heading")).toHaveText("Ready to watch 2");
    await expect(ready.getByRole("link")).toHaveText(["Inception", "Breaking Bad"]);
    await expect(ready.getByRole("listitem").first()).toContainText("Netflix");

    const elsewhere = section(page, "Not on your services");
    await expect(elsewhere.getByRole("heading")).toHaveText("Not on your services 1");
    await expect(elsewhere.getByRole("link")).toHaveText(["The Godfather"]);
    await expect(elsewhere.getByRole("listitem")).toContainText("Amazon Prime Video");
  });

  test("a favourite moves to the top and stays there", async ({ page, backend }) => {
    const ready = section(page, "Ready to watch");
    const star = page.getByRole("button", { name: "Favourite Breaking Bad" });
    await expect(star).toHaveAttribute("aria-pressed", "false");

    await star.click();

    await expect(star).toHaveAttribute("aria-pressed", "true");
    await expect(ready.getByRole("link")).toHaveText(["Breaking Bad", "Inception"]);
    await expect.poll(() => backend.item(breakingBad).favourite).toBe(true);

    await page.reload();
    await expect(ready.getByRole("link")).toHaveText(["Breaking Bad", "Inception"]);

    await star.click();
    await expect(ready.getByRole("link")).toHaveText(["Inception", "Breaking Bad"]);
    await expect.poll(() => backend.item(breakingBad).favourite).toBe(false);
  });

  test("a watched title moves to the Watched tab, and can be moved back", async ({ page, backend }) => {
    await page.getByRole("button", { name: "Mark Inception as watched" }).click();

    await expect(page.getByRole("button", { name: "To watch 2" })).toBeVisible();
    await expect(section(page, "Ready to watch").getByRole("link")).toHaveText(["Breaking Bad"]);
    await expect.poll(() => backend.item(inception).status).toBe("watched");
    expect(backend.item(inception).watched_at).toBeTruthy();

    await page.getByRole("button", { name: "Watched 1" }).click();
    const watched = section(page, "Watched");
    await expect(watched.getByRole("link")).toHaveText(["Inception"]);
    // Watched titles are no longer something to favourite.
    await expect(page.getByRole("button", { name: "Favourite Inception" })).toHaveCount(0);

    await page.getByRole("button", { name: "Move Inception back to the list" }).click();

    await expect(page.getByText("Titles you mark as watched show up here.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Watched 0" })).toBeVisible();
    await page.getByRole("button", { name: "To watch 3" }).click();
    await expect(section(page, "Ready to watch").getByRole("link")).toHaveText([
      "Inception",
      "Breaking Bad",
    ]);
    await expect.poll(() => backend.item(inception)).toMatchObject({ status: "to_watch", watched_at: null });
  });

  test("a removed title is gone from the list", async ({ page, backend }) => {
    await page.getByRole("button", { name: "Remove The Godfather" }).click();

    await expect(page.getByRole("heading", { name: "Not on your services" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "To watch 2" })).toBeVisible();
    await expect.poll(() => backend.item(godfather)).toBeUndefined();

    await page.reload();
    await expect(page.getByRole("heading", { name: "Ready to watch" })).toBeVisible();
    await expect(page.getByRole("link", { name: "The Godfather" })).toHaveCount(0);
  });

  test("the list can be narrowed to movies or series", async ({ page }) => {
    const titles = page.getByRole("main").getByRole("listitem").getByRole("link");
    const filter = (name) => page.getByRole("button", { name, exact: true });

    await filter("Series").click();
    await expect(filter("Series")).toHaveAttribute("aria-pressed", "true");
    await expect(titles).toHaveText(["Breaking Bad"]);

    await filter("Movies").click();
    await expect(titles).toHaveText(["Inception", "The Godfather"]);
    // The tab counts cover the whole list, whatever the filter.
    await expect(page.getByRole("button", { name: "To watch 3" })).toBeVisible();

    await filter("All").click();
    await expect(titles).toHaveCount(3);
  });

  test("a title links to its own page", async ({ page }) => {
    await page.getByRole("link", { name: "Breaking Bad" }).click();

    await expect(page).toHaveURL(/\/title\/tv\/1396$/);
    await expect(page.getByRole("heading", { name: "Breaking Bad", level: 1 })).toBeVisible();
  });

  test("a change that cannot be saved is reported and undone", async ({ page, backend }) => {
    backend.failingWrites = 1;
    await page.getByRole("button", { name: "Remove The Godfather" }).click();

    const banner = page.getByRole("alert").filter({ hasText: "Could not remove the title" });
    await expect(banner).toContainText("simulated database failure");
    // The screen goes back to what the database still holds.
    await expect(section(page, "Not on your services").getByRole("link")).toHaveText(["The Godfather"]);
    expect(backend.item(godfather)).toBeDefined();

    await banner.getByRole("button", { name: "Dismiss" }).click();
    await expect(banner).toHaveCount(0);
  });
});

test("a filter with no matches says so", async ({ page, backend, signIn }) => {
  backend.seed({ services: [SERVICES.netflix], items: [inception] });
  await stubAvailability(page, AVAILABILITY);
  await signIn();
  await expect(page.getByRole("link", { name: "Inception" })).toBeVisible();

  await page.getByRole("button", { name: "Series", exact: true }).click();

  await expect(page.getByText("Nothing of this kind on your list.")).toBeVisible();
});

test("without services the list is shown as one section", async ({ page, backend, signIn }) => {
  backend.seed({ services: [], items: [inception, godfather] });
  await stubAvailability(page, AVAILABILITY);
  await signIn();

  const toWatch = section(page, "To watch");
  await expect(toWatch.getByRole("heading")).toHaveText("To watch 2");
  await expect(toWatch.getByRole("link")).toHaveText(["Inception", "The Godfather"]);
  await expect(page.getByRole("heading", { name: "Ready to watch" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Choose services →" })).toBeVisible();
});

test("the watchlist fits a phone screen", async ({ page, backend, signIn }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  backend.seed({ services: [SERVICES.netflix], items: [inception, breakingBad, godfather] });
  await stubAvailability(page, AVAILABILITY);
  await signIn();
  await expect(page.getByRole("heading", { name: "Ready to watch" })).toBeVisible();

  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflows).toBe(false);
  await expect(page.getByRole("navigation").getByRole("link", { name: "Discover" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Inception" })).toBeInViewport();
});
