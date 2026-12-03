import { SERVICES, expect, test } from "./fixtures";

const service = (page, name) => page.getByRole("checkbox", { name, exact: true });
const country = (page) => page.getByRole("combobox", { name: /Country/ });

test("ticking services saves them straight away", async ({ page, backend, signIn }) => {
  await signIn("/services");
  await expect(page.getByRole("heading", { name: "Services in Netherlands" })).toHaveText(
    "Services in Netherlands 0 selected",
  );
  await expect(country(page)).toHaveValue("NL");

  await service(page, "Netflix").click();
  await service(page, "Disney Plus").click();

  await expect(service(page, "Netflix")).toBeChecked();
  await expect(service(page, "Disney Plus")).toBeChecked();
  await expect(page.getByRole("heading", { name: "Services in Netherlands" })).toContainText(
    "2 selected",
  );
  await expect
    .poll(() => backend.profile)
    .toEqual({ region: "NL", provider_ids: [SERVICES.netflix, SERVICES.disneyPlus] });

  // Still there after coming back.
  await page.reload();
  await expect(service(page, "Netflix")).toBeChecked();
  await expect(service(page, "Disney Plus")).toBeChecked();
  await expect(service(page, "Videoland")).not.toBeChecked();

  await service(page, "Netflix").click();
  await expect(service(page, "Netflix")).not.toBeChecked();
  await expect.poll(() => backend.profile.provider_ids).toEqual([SERVICES.disneyPlus]);
});

test("the list of services can be filtered by name", async ({ page, signIn }) => {
  await signIn("/services");
  await expect(service(page, "Netflix")).toBeVisible();

  await page.getByRole("searchbox", { name: "Filter services" }).fill("videol");

  await expect(page.getByRole("checkbox")).toHaveText(["Videoland"]);

  await page.getByRole("searchbox", { name: "Filter services" }).fill("");
  await expect(service(page, "Netflix")).toBeVisible();
});

test("changing country clears the selection and lists that country's services", async ({
  page,
  backend,
  signIn,
}) => {
  backend.seed({ region: "NL", services: [SERVICES.netflix] });
  await signIn("/services");
  await expect(service(page, "Netflix")).toBeChecked();
  await expect(service(page, "Videoland")).toBeVisible();

  await country(page).selectOption({ label: "United States" });

  await expect(page.getByRole("heading", { name: "Services in United States" })).toHaveText(
    "Services in United States 0 selected",
  );
  await expect(service(page, "Netflix")).not.toBeChecked();
  // Videoland is a Dutch service.
  await expect(service(page, "Videoland")).toHaveCount(0);
  await expect.poll(() => backend.profile).toEqual({ region: "US", provider_ids: [] });

  // The rest of the app follows the new country.
  await page.getByRole("link", { name: "Watchlist" }).click();
  await expect(page.getByText("Your list, matched to your services in United States.")).toBeVisible();
});

test("the chosen services are what the watchlist asks about", async ({ page, signIn }) => {
  await signIn();
  await expect(page.getByRole("link", { name: "Choose services →" })).toBeVisible();

  await page.getByRole("link", { name: "My services" }).click();
  await service(page, "Netflix").click();
  await expect(service(page, "Netflix")).toBeChecked();
  await page.getByRole("link", { name: "Watchlist" }).click();

  await expect(page.getByRole("heading", { name: "Watch next" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose services →" })).toHaveCount(0);
});
