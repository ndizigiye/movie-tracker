import { USER, expect, submitButton, test } from "./fixtures";

const signedOutHeading = "Know what to watch next, on the services you already pay for.";

test.describe("signed out", () => {
  for (const path of ["/", "/discover", "/services", "/title/movie/27205"]) {
    test(`${path} asks the visitor to sign in`, async ({ page }) => {
      await page.goto(path);

      await expect(page.getByRole("heading", { name: signedOutHeading })).toBeVisible();
      await expect(page.getByLabel("Email")).toBeVisible();
      await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
      // Nothing of the app itself is offered yet.
      await expect(page.getByRole("navigation")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
    });
  }

  test("an unknown address shows the not-found page", async ({ page }) => {
    const response = await page.goto("/no-such-page");

    expect(response.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "This page could not be found." })).toBeVisible();
  });
});

test.describe("signing in", () => {
  test("with the right email and password opens the watchlist", async ({ page, backend }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill(USER.email);
    await page.getByLabel("Password").fill(USER.password);
    await page.getByLabel("Password").press("Enter");

    await expect(page.getByRole("heading", { name: "Watch next" })).toBeVisible();
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link")).toHaveText(["Watchlist", "Discover", "My services"]);
    await expect(nav.getByRole("link", { name: "Watchlist" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("banner")).toContainText(USER.email);
    expect(backend.requestsTo("POST", "/auth/v1/token")).toHaveLength(1);
  });

  test("with a wrong password shows the reason and stays signed out", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill(USER.email);
    await page.getByLabel("Password").fill("not-the-password");
    await submitButton(page).click();

    await expect(page.locator("form").getByRole("alert")).toHaveText("Invalid login credentials");
    await expect(submitButton(page)).toBeEnabled();
    await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
  });

  test("a password that is too short is not sent", async ({ page, backend }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill(USER.email);
    await page.getByLabel("Password").fill("12345");
    await submitButton(page).click();

    const valid = await page.getByLabel("Password").evaluate((input) => input.validity.valid);
    expect(valid).toBe(false);
    expect(backend.requestsTo("POST", "/auth/v1/token")).toHaveLength(0);
  });

  test("on a deep link keeps the visitor on that page", async ({ page, signIn }) => {
    await signIn("/services");

    await expect(page).toHaveURL(/\/services$/);
    await expect(page.getByRole("heading", { name: "My services" })).toBeVisible();
  });

  test("survives a reload", async ({ page, signIn }) => {
    await signIn();
    await page.reload();

    await expect(page.getByRole("heading", { name: "Watch next" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  });

  test("a failure reported in the address is shown, then removed from it", async ({ page }) => {
    await page.goto("/?error=access_denied&error_description=The+link+has+expired");

    await expect(page.locator("form").getByRole("alert")).toHaveText("The link has expired");
    await expect(page).toHaveURL(/\/$/);
  });
});

test("signing out returns to the sign-in screen", async ({ page, signIn, backend }) => {
  await signIn();
  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page.getByRole("heading", { name: signedOutHeading })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  expect(backend.requestsTo("POST", "/auth/v1/logout")).toHaveLength(1);

  // The session is gone for good, not just hidden.
  await page.reload();
  await expect(page.getByLabel("Email")).toBeVisible();
});

test.describe("creating an account", () => {
  test("asks the visitor to confirm their email", async ({ page, backend }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("button", { name: "Create account" }).first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.getByLabel("Email").fill("someone-new@example.com");
    await page.getByLabel("Password").fill("a-new-password");
    await submitButton(page).click();

    await expect(page.getByRole("status")).toHaveText(
      "Check your inbox to confirm your email, then sign in.",
    );
    const [signUp] = backend.requestsTo("POST", "/auth/v1/signup");
    expect(signUp.body).toMatchObject({ email: "someone-new@example.com" });
  });

  test("switching between sign in and create account clears the last error", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill(USER.email);
    await page.getByLabel("Password").fill("not-the-password");
    await submitButton(page).click();
    await expect(page.locator("form").getByRole("alert")).toBeVisible();

    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.locator("form").getByRole("alert")).toHaveCount(0);
    await expect(submitButton(page)).toHaveText("Create account");
  });
});

test.describe("Google sign-in", () => {
  test("sends the visitor to the sign-in provider", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Continue with Google" }).click();

    await expect(page).toHaveURL(/\/auth\/v1\/authorize\?.*provider=google/);
    // Back to the page the visitor came from, with the account chooser shown.
    const target = new URL(page.url());
    expect(target.searchParams.get("redirect_to")).toMatch(/^https?:\/\/[^/]+\/$/);
    expect(target.searchParams.get("prompt")).toBe("select_account");
  });

  test("explains itself when the site has not switched Google on", async ({ page, backend }) => {
    backend.googleEnabled = false;
    await page.goto("/");
    await page.getByRole("button", { name: "Continue with Google" }).click();

    await expect(page.locator("form").getByRole("alert")).toHaveText(
      "Google sign-in is not switched on for this site yet.",
    );
    await expect(page).toHaveURL(/\/$/);
  });
});
