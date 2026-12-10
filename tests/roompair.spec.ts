import { test, expect, type Page } from "@playwright/test";

/**
 * End-to-end flows for the RoomPair demo, in the chosen Card design
 * language with tabbed profile details. Selectors use roles and names.
 */

const card = (page: Page) =>
  page
    .getByRole("heading", {
      level: 2,
      // A card's heading is "Name, age"
      name: /^\p{L}+, \d+/u,
    })
    .first();

async function openApp(page: Page) {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Discover",
      level: 1,
    }),
  ).toBeVisible();
}

test("discover shows the card and grouped details; arrows pass, undo restores", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openApp(page);
  await expect(card(page)).toHaveText(/^Ella/);
  const portrait = page.getByRole("img", { name: "Ella" }).first();
  await expect
    .poll(() =>
      portrait.evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(100);
  // Card language; Home → Person → Fit sit under the card, as tabs, reached
  // by scrolling (there is no button on the card for it)
  await expect(page.locator("[data-direction]").first()).toHaveAttribute(
    "data-direction",
    "card",
  );
  await expect(
    page.getByRole("button", { name: "More about Ella" }),
  ).toHaveCount(0);
  const details = page.getByRole("region", { name: "About Ella" });
  await details.scrollIntoViewIfNeeded();
  const tabs = details.getByRole("tablist", { name: "Profile sections" });
  await expect(tabs).toBeVisible();
  await expect(details.getByRole("tabpanel")).toContainText(/the room/i);
  await tabs.getByRole("tab", { name: "Ella" }).click();
  await expect(details.getByRole("tabpanel")).toContainText(/Ella/);
  await tabs.getByRole("tab", { name: /% fit/ }).click();
  await expect(details.getByRole("tabpanel")).toContainText(/96/);
  await page.locator(":focus").blur();
  await page.keyboard.press("ArrowLeft");
  await expect(card(page)).toHaveText(/^Ines/);
  await expect(page.getByRole("status")).toContainText("Skipped");
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(card(page)).toHaveText(/^Ella/);
  expect(errors).toEqual([]);
});

test("people you already have a conversation with stay out of Discover", async ({
  page,
}) => {
  await openApp(page);
  // Maya and Sofia are in Messages already: go through the whole deck and
  // make sure neither of them comes up.
  const seen: string[] = [];
  const done = page.getByRole("heading", { name: "That's everyone for now" });
  for (let i = 0; i < 30 && !(await done.isVisible()); i++) {
    const name = (await card(page).textContent()) ?? "";
    seen.push(name);
    await page.keyboard.press("ArrowLeft");
    await expect(card(page).or(done)).not.toHaveText(name);
  }
  await expect(done).toBeVisible();
  expect(seen.length).toBeGreaterThan(2);
  // Browse everyone again brings the deck back
  await page.getByRole("button", { name: "Go through them again" }).click();
  await expect(card(page)).toBeVisible();
  expect(seen.filter((n) => /^(Maya|Sofia)\b/.test(n))).toEqual([]);
});

test("tap the right or left of the card to step through its photos", async ({
  page,
}) => {
  await openApp(page);
  await expect(card(page)).toHaveText(/^Ella/);
  const photo = page
    .getByRole("article", { name: /^Ella/ })
    .locator("img")
    .first();
  const first = await photo.getAttribute("src");
  const prev = page.getByRole("button", { name: "Previous photo" });
  const next = page.getByRole("button", { name: "Next photo" });
  await expect(prev).toBeDisabled();
  await next.click();
  await expect(photo).not.toHaveAttribute("src", first ?? "");
  await expect(prev).toBeEnabled();
  await prev.click();
  await expect(photo).toHaveAttribute("src", first ?? "");
  // Room seekers see the room's photos first, then the host's
  for (let i = 0; i < 4; i++) await next.click();
  await expect(photo).toHaveAttribute("src", /ella-\d\.jpg/);
  await expect(next).toBeDisabled();
  // A new card starts again from its first photo
  await page.keyboard.press("ArrowLeft");
  await expect(card(page)).not.toHaveText(/^Ella/);
  await expect(
    page.getByRole("button", { name: "Previous photo" }),
  ).toBeDisabled();
});

test("a mutual like opens a match, then a conversation with a simulated reply", async ({
  page,
}) => {
  await openApp(page);
  await page.keyboard.press("ArrowRight");
  const match = page.getByRole("dialog", { name: "It’s a RoomPair!" });
  await expect(match).toBeVisible();
  // Full-screen "Team up!" with both of you, the fit and a first message
  await expect(match.getByRole("heading", { name: "Team up!" })).toBeVisible();
  await expect(match.getByText("96% fit")).toBeVisible();
  await expect(
    match.getByRole("group", { name: "Quick starters" }),
  ).toBeVisible();
  await match
    .getByRole("textbox", { name: "Say hi to Ella" })
    .fill("What’s your ideal Sunday at home?");
  await match.getByRole("button", { name: "Send", exact: true }).click();
  await expect(match).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Messages", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText("What’s your ideal Sunday at home?").last(),
  ).toBeVisible();
  const conversation = page.getByRole("region", { name: "Ella" });
  await expect(
    conversation.getByText(/respect each other’s space/),
  ).toBeVisible({ timeout: 6000 });
});

test("likes: people who liked you as tiles; a match moves to Messages", async ({
  page,
}) => {
  await openApp(page);
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  // There is no My space and nothing to save any more
  await expect(nav.getByRole("button", { name: /My space/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Save room/ })).toHaveCount(0);
  await nav.getByRole("button", { name: /Likes/ }).click();
  // Only people who liked you; no tab for the people you liked
  await expect(page.getByRole("tab", { name: /Your likes/ })).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: /^Liked you · \d+/ }),
  ).toBeVisible();
  // Maya is already in a conversation, so she is not waiting here.
  await expect(page.getByRole("button", { name: /^Maya/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Ella, 23/ }).click();
  await expect(
    page.getByRole("banner").getByRole("heading", { level: 1 }),
  ).toHaveText("Ella");
  await page.getByRole("button", { name: "Team up" }).click();
  await expect(
    page.getByRole("dialog", { name: "It’s a RoomPair!" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep swiping" }).click();
  // Ella left Likes and is now a new match in Messages
  await expect(page.getByRole("button", { name: /^Ella, 23/ })).toHaveCount(0);
  await nav.getByRole("button", { name: /Messages/ }).click();
  await expect(
    page.getByRole("button", { name: /^Ella/ }).first(),
  ).toBeVisible();
});

test("filters validate, onboarding updates the profile, report and block work", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: "Filters" }).click();
  const filters = page.getByRole("dialog", { name: "Filters" });
  await filters
    .getByRole("spinbutton", { name: "Monthly budget, from" })
    .fill("900");
  await expect(filters.getByRole("alert")).toContainText("maximum budget");
  // Equal is not "above"; an emptied city is an inline error, not a pop-up
  await filters
    .getByRole("spinbutton", { name: "Monthly budget, from" })
    .fill("650");
  await expect(filters.getByRole("alert")).toContainText("maximum budget");
  await filters
    .getByRole("spinbutton", { name: "Monthly budget, from" })
    .fill("350");
  await filters.getByRole("textbox", { name: "City" }).fill("");
  await filters.getByRole("button", { name: "Show my people" }).click();
  await expect(filters.getByRole("alert")).toContainText("Enter a city.");
  await filters.getByRole("textbox", { name: "City" }).fill("Riga");
  await filters.getByRole("button", { name: "Show my people" }).click();
  await expect(filters).toBeHidden();

  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("button", { name: "Set up my profile" }).click();
  const setup = page.getByRole("dialog", { name: "Your profile" });
  await setup.getByRole("textbox", { name: "Your first name" }).fill("");
  await setup.getByRole("button", { name: "Continue" }).click();
  await expect(setup.getByRole("alert")).toContainText(
    "Please enter your name",
  );
  await setup.getByRole("textbox", { name: "Your first name" }).fill("Deniz");
  // One question per screen: walk on to the one about guests.
  const question = setup.getByRole("heading", { level: 2 });
  for (let i = 0; i < 20; i++) {
    if ((await question.textContent())?.startsWith("How often")) break;
    await setup.getByRole("button", { name: "Continue" }).click();
  }
  await expect(question).toHaveText("How often do you have guests over?");
  await setup.getByRole("radio", { name: "Often" }).click();
  await expect(setup.getByRole("radio", { name: "Often" })).toBeChecked();
  // Going back keeps the answer.
  await setup.getByRole("button", { name: "Back" }).click();
  await setup.getByRole("button", { name: "Continue" }).click();
  await expect(setup.getByRole("radio", { name: "Often" })).toBeChecked();
  for (let i = 0; i < 12; i++) {
    if ((await question.textContent())?.startsWith("You are all set")) break;
    // Optional questions can be skipped.
    const skip = setup.getByRole("button", { name: "Skip", exact: true });
    await (
      (await skip.count())
        ? skip
        : setup.getByRole("button", { name: "Continue" })
    ).click();
  }
  await expect(question).toHaveText("You are all set, Deniz!");
  // One answer says both what you do and what you accept.
  for (let i = 0; i < 12; i++) {
    if ((await question.textContent()) === "Do you smoke?") break;
    await setup.getByRole("button", { name: "Back" }).click();
  }
  await setup.getByRole("radio", { name: /Yes, I smoke/ }).click();
  for (let i = 0; i < 12; i++) {
    if ((await question.textContent())?.startsWith("You are all set")) break;
    await setup.getByRole("button", { name: "Continue" }).click();
  }
  await setup.getByRole("button", { name: "Save and show people" }).click();
  await expect(page.getByRole("status")).toContainText("Deniz");
  // Discover puts its filters at the top right, where other pages show your initial.
  await expect(
    page.getByRole("banner").getByRole("button", { name: "Filters" }),
  ).toBeVisible();
  // The top bar shows the page title, not the logo.
  await expect(
    page
      .getByRole("banner")
      .getByRole("heading", { level: 1, name: "Discover" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /My profile/ })
    .click();
  await expect(page.getByRole("heading", { name: /^Deniz, / })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /Discover/ })
    .click();

  await page
    .getByRole("region", { name: "About Ella" })
    .getByRole("button", { name: "Report" })
    .click();
  const options = page.getByRole("dialog", { name: "Profile options" });
  await options.getByRole("button", { name: /^Block Ella/ }).click();
  await expect(page.getByRole("status")).toContainText("blocked");
  await expect(card(page)).not.toHaveText(/Ella/);
});

test("what you are looking for decides who Discover shows", async ({
  page,
}) => {
  await openApp(page);
  // Looking for a room (default): hosts, room first.
  await expect(card(page)).toHaveText(/^Ella/);
  await expect(
    page.getByRole("img", { name: "A sunny room in Āgenskalns" }).first(),
  ).toBeVisible();
  await expect(page.getByRole("radio", { name: "Find a room" })).toHaveCount(0);

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: /My profile/ }).click();
  await page.getByRole("button", { name: /Why you're here/ }).click();
  await page
    .getByRole("radio", { name: /I have a room, I need a flatmate/ })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "people looking for a room",
  );
  await nav.getByRole("button", { name: "Discover" }).click();
  // A host without a room photo is held back: required fields come first,
  // and nobody can be liked meanwhile.
  await expect(
    page.getByRole("heading", { name: "Finish your profile to start" }),
  ).toBeVisible();
  await expect(page.getByText("Name your room")).toBeVisible();
  await expect(page.getByText("Add a photo of the room")).toBeVisible();
  await page.getByRole("button", { name: "Complete my profile" }).click();
  await expect(
    page.getByRole("banner").getByRole("heading", { name: "Edit profile" }),
  ).toBeVisible();
  await page
    .getByRole("region", { name: "My room" })
    .locator('input[type="file"]')
    .setInputFiles("public/images/sofia-room-1.jpg");
  await expect(
    page
      .getByRole("list", { name: "Room photos" })
      .getByRole("button", { name: "Main photo" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Title: Add" }).click();
  const roomDialog = page.getByRole("dialog", { name: "My room" });
  await roomDialog.getByLabel("Title").fill("Sunny room in Centrs");
  await roomDialog.getByRole("button", { name: "Save" }).click();
  await expect(roomDialog).toBeHidden();
  await nav.getByRole("button", { name: "Discover" }).click();
  // Having a room: only people looking for one. Leo is
  // looking too, but you already have a conversation with him.
  // The best fit for the demo host among people looking for a room
  await expect(card(page)).toHaveText(/^Chidi/);
});

test("my profile: preview from the photo, then edit photos, questions and interests", async ({
  page,
}) => {
  await openApp(page);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /My profile/ })
    .click();
  // The photo opens the card others see
  await page.getByRole("button", { name: /Preview my card/ }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Your card" })
      .getByRole("heading", { name: /Alex, \d+/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  const before = await page
    .getByRole("button", { name: /Preview my card/ })
    .getAttribute("aria-label");

  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  // The sub-page bar holds only the back button and the page name
  await expect(
    page.getByRole("banner").getByRole("heading", { name: "Edit profile" }),
  ).toBeVisible();
  await expect(page.getByRole("banner").getByRole("progressbar")).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Add a question" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a prompt" });
  await dialog
    .getByRole("textbox", { name: "Your answer" })
    .fill("Cooking for everyone.");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Cooking for everyone.")).toBeVisible();
  await page.getByRole("button", { name: "Edit interests" }).click();
  const interests = page.getByRole("dialog", { name: "Interests" });
  await interests.getByRole("button", { name: "Yoga" }).click();
  await interests.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: /^Yoga$/ }),
  ).toBeVisible();
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles("public/images/sofia-room-1.jpg");
  await expect(
    page.getByRole("button", { name: /Photo 2: make main/ }),
  ).toBeVisible();
  // Hosts get a room section
  await page.getByRole("button", { name: /Why you're here/ }).click();
  await page
    .getByRole("radio", { name: /I have a room, I need a flatmate/ })
    .click();
  await expect(page.getByRole("heading", { name: "My room" })).toBeVisible();

  // Back, in the top bar, returns to the profile page; completion went up
  await expect(
    page.getByRole("banner").getByRole("heading", { name: "Edit profile" }),
  ).toBeVisible();
  await page.getByRole("banner").getByRole("button", { name: "Back" }).click();
  await expect(
    page.getByRole("button", { name: /Preview my card/ }),
  ).not.toHaveAttribute("aria-label", before!);
});

test("Turkish interface and a phone-sized layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openApp(page);
  const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(mobileNav).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await expect(page.getByRole("button", { name: /Design/ })).toHaveCount(0);
  await mobileNav.getByRole("button", { name: /My profile/ }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("tr");
  await page.keyboard.press("Escape");
  const turkishNav = page.getByRole("navigation", { name: "Mobil gezinme" });
  await expect(
    turkishNav.getByRole("button", { name: /Keşfet/ }),
  ).toBeVisible();
  await turkishNav.getByRole("button", { name: /Mesajlar/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(
    "Messages",
  );
});

test("the look is locked to Courtyard in light mode, whatever was saved", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() =>
    localStorage.setItem(
      "roompair.appearance",
      JSON.stringify({ palette: "volt", theme: "dark" }),
    ),
  );
  await openApp(page);
  const shell = page.locator("[data-direction]").first();
  await expect(shell).toHaveAttribute("data-palette", "courtyard");
  await expect(shell).toHaveAttribute("data-theme", "light");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: /My profile/ }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("radio", { name: /Volt/ })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: /^Dark/ })).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
  });

  test("an open conversation is a sub-page: back and name in the top bar", async ({
    page,
  }) => {
    await openApp(page);
    const nav = page.getByRole("navigation", { name: "Mobile navigation" });
    await nav.getByRole("button", { name: /Messages/ }).click();
    // New matches sit on top as tiles
    await expect(
      page.getByRole("heading", { name: /New matches/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: /^Maya/ }).click();
    const bar = page.getByRole("banner");
    await expect(bar.getByRole("heading", { level: 1 })).toHaveText("Maya");
    await expect(
      bar.getByRole("button", { name: "Conversation options" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Maya, 22/ })).toBeHidden();
    // The bar says who it is, and the tab bar makes room for the conversation
    await expect(bar).toContainText(/\d+% fit · Host · /);
    await expect(nav).toBeHidden();
    // One day line, and the time once per run of messages, not on each bubble
    const thread = page.getByRole("region", { name: "Maya" });
    await expect(thread.getByText("Today", { exact: true })).toBeVisible();
    await expect(thread.getByText("10:28", { exact: true })).toHaveCount(1);
    // Their profile opens from the bar, without a second Message button
    await bar.getByRole("button", { name: "View profile: Maya" }).click();
    const profile = page.getByRole("dialog", { name: /^Maya, / });
    await expect(profile.getByRole("heading", { level: 2 })).toHaveText(
      /^Maya, \d+/,
    );
    await expect(profile.getByRole("button", { name: "Message" })).toHaveCount(
      0,
    );
    await page.keyboard.press("Escape");
    await expect(profile).toBeHidden();
    // The composer closes the page, with a photo button on its left
    const composer = page.getByRole("textbox", { name: "Write a message" });
    await expect(composer).toBeInViewport();
    await page
      .locator('input[type="file"][accept="image/*"]')
      .setInputFiles("public/images/maya-room-1.jpg");
    await expect(
      thread.getByRole("img", { name: "Photo", exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: "Maya" })
        .getByText("Thanks for the photo!"),
    ).toBeVisible({
      timeout: 10_000,
    });
    await bar.getByRole("button", { name: "Back" }).click();
    await expect(bar.getByRole("heading", { level: 1 })).toHaveText("Messages");
    await expect(nav).toBeVisible();
  });

  test("unmatching from the person in the top bar returns to the list", async ({
    page,
  }) => {
    await openApp(page);
    const nav = page.getByRole("navigation", { name: "Mobile navigation" });
    await nav.getByRole("button", { name: /Messages/ }).click();
    await page.getByRole("button", { name: /^Maya/ }).click();
    const bar = page.getByRole("banner");
    await bar.getByRole("button", { name: "View profile: Maya" }).click();
    const profile = page.getByRole("dialog", { name: /^Maya, / });
    await profile.getByRole("button", { name: "Unmatch" }).click();
    const confirm = page.getByRole("dialog", { name: "Unmatch Maya?" });
    await expect(confirm).toContainText("disappear for both of you");
    // Changing your mind keeps everything.
    await confirm.getByRole("button", { name: "Keep the match" }).click();
    await expect(confirm).toBeHidden();
    await expect(bar.getByRole("heading", { level: 1 })).toHaveText("Maya");

    await bar.getByRole("button", { name: "Conversation options" }).click();
    await page
      .getByRole("dialog", { name: "Profile options" })
      .getByRole("button", { name: "Unmatch" })
      .click();
    await page
      .getByRole("dialog", { name: "Unmatch Maya?" })
      .getByRole("button", { name: "Unmatch" })
      .click();
    await expect(page.getByRole("status")).toContainText("You unmatched Maya.");
    await expect(bar.getByRole("heading", { level: 1 })).toHaveText("Messages");
    await expect(nav).toBeVisible();
    await expect(page.getByRole("button", { name: /^Maya/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Elīna/ })).toBeVisible();
  });

  test("the page never gets wider than the phone", async ({ page }) => {
    // Anything past the right edge makes a phone lay the page out wider and
    // zoom it, so the tab bar and the score bars get cut off.
    await openApp(page);
    await expect(card(page)).toBeVisible();
    expect(
      await page.evaluate(() =>
        Math.max(window.innerWidth, document.documentElement.scrollWidth),
      ),
    ).toBe(360);
    // Cards use the phone's width instead of shrinking into a column.
    const nav = page.getByRole("navigation", { name: "Mobile navigation" });
    const widthOf = (name: string) =>
      page
        .getByRole("article", { name })
        .first()
        .evaluate((el) => el.getBoundingClientRect().width);
    expect(await widthOf("Ella, 23")).toBeGreaterThan(300);
    await nav.getByRole("button", { name: /My profile/ }).click();
    await page
      .getByRole("button", { name: "Edit profile", exact: true })
      .click();
    expect(
      await page
        .getByRole("list", { name: "My photos" })
        .evaluate((el) => el.getBoundingClientRect().width),
    ).toBeGreaterThan(300);
    await nav.getByRole("button", { name: /Discover/ }).click();
    // A card flying out of view or a sticker past the edge must stay clipped.
    await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.cssText =
        "width:200px;height:10px;transform:translateX(300px)";
      document.querySelector("main")!.append(probe);
    });
    await page.waitForTimeout(300);
    expect(
      await page.evaluate(() =>
        Math.max(window.innerWidth, document.documentElement.scrollWidth),
      ),
    ).toBe(360);
  });
});

test("closing one dialog into another leaves the page scrollable", async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("button", { name: "Set up my profile" }).click();
  const setup = page.getByRole("dialog", { name: "Your profile" });
  await expect(setup).toBeVisible();
  // The full setup closes only by finishing it.
  for (let step = 0; step < 30; step++) {
    const finish = setup.getByRole("button", { name: /Save and show people/ });
    if (await finish.count()) {
      await finish.click();
      break;
    }
    await setup.getByRole("button", { name: "Continue" }).click();
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.body.style.overflow))
    .toBe("");
});

test("an answer opened from Edit profile is saved on its own; full setup lands on Discover", async ({
  page,
}) => {
  await openApp(page);
  await page
    .getByRole("button", { name: /My profile/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await page
    .getByRole("button", { name: /Tidiness/ })
    .first()
    .click();
  const setup = page.getByRole("dialog", { name: "Your profile" });
  // Only that question is shown, with Save instead of a walk through the rest.
  await expect(setup.getByRole("heading", { level: 2 })).toHaveText(
    "How tidy do you keep things?",
  );
  await setup.getByRole("radio", { name: "Spotless" }).click();
  await setup.getByRole("button", { name: "Save", exact: true }).click();
  await expect(setup).toBeHidden();
  await expect(page.getByRole("status")).toContainText("Saved.");
  await expect(
    page.getByRole("banner").getByRole("heading", { name: "Edit profile" }),
  ).toBeVisible();

  // The whole setup, started again, ends on Discover.
  await page.reload();
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("button", { name: "Set up my profile" }).click();
  // The full setup has no way out but finishing it.
  await expect(setup.getByRole("button", { name: "Close" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(setup).toBeVisible();
  for (let step = 0; step < 30; step++) {
    const finish = setup.getByRole("button", { name: /Save and show people/ });
    if (await finish.count()) {
      await finish.click();
      break;
    }
    await setup.getByRole("button", { name: "Continue" }).click();
  }
  await expect(setup).toBeHidden();
  await expect(page.getByRole("button", { name: "Filters" })).toBeVisible();
});

test("a blocked person can be unblocked from the profile page and comes back to Discover", async ({
  page,
}) => {
  await openApp(page);
  await expect(card(page)).toHaveText(/^Ella/);
  await page
    .getByRole("region", { name: "About Ella" })
    .getByRole("button", { name: "Report" })
    .click();
  await page
    .getByRole("dialog", { name: "Profile options" })
    .getByRole("button", { name: /^Block Ella/ })
    .click();
  await expect(card(page)).not.toHaveText(/Ella/);

  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /My profile/ })
    .click();
  await page.getByRole("button", { name: /Blocked people/ }).click();
  const blocked = page.getByRole("dialog", { name: "Blocked people" });
  await expect(blocked).toContainText("Ella");
  await blocked.getByRole("button", { name: "Unblock" }).click();
  await expect(blocked).toContainText("You have not blocked anyone.");
  await page.keyboard.press("Escape");

  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /Discover/ })
    .click();
  await expect(card(page)).toHaveText(/^Ella/);
});

test("unmatching removes the conversation for good and keeps them out of Discover", async ({
  page,
}) => {
  await openApp(page);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /Messages/ })
    .click();
  await page.getByRole("button", { name: /^Maya/ }).click();
  const thread = page.getByRole("region", { name: "Maya" });
  await thread.getByRole("button", { name: "Conversation options" }).click();
  const options = page.getByRole("dialog", { name: "Profile options" });
  await options.getByRole("button", { name: "Unmatch" }).click();
  const confirm = page.getByRole("dialog", { name: "Unmatch Maya?" });
  await expect(confirm).toContainText("This cannot be undone.");
  await confirm.getByRole("button", { name: "Unmatch" }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByRole("status")).toContainText("You unmatched Maya.");
  await expect(page.getByRole("region", { name: "Maya" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Maya/ })).toHaveCount(0);

  // Saved: still gone after a reload, and recorded as a pass.
  await page.reload();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /Messages/ })
    .click();
  await expect(page.getByRole("button", { name: /^Elīna/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Maya/ })).toHaveCount(0);
  const decisions = await page.evaluate(
    () => JSON.parse(localStorage.getItem("roompair-demo-v1")!).decisions,
  );
  expect(decisions).toContainEqual({ id: "maya", action: "pass" });

  // Someone you are not matched with has no Unmatch option.
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /Discover/ })
    .click();
  await expect(card(page)).toHaveText(/^Ella/);
  await page
    .getByRole("region", { name: "About Ella" })
    .getByRole("button", { name: "Report" })
    .click();
  await expect(
    page
      .getByRole("dialog", { name: "Profile options" })
      .getByRole("button", { name: "Unmatch" }),
  ).toHaveCount(0);
});

test("in Turkish, a conversation starter gets a Turkish reply", async ({
  page,
}) => {
  await openApp(page);
  await page.evaluate(() => localStorage.setItem("roompair.locale", "tr"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await page
    .getByRole("navigation")
    .first()
    .getByRole("button", { name: /Mesajlar/ })
    .click();
  await page.getByRole("textbox").last().fill("Kira bütçen ne kadar?");
  await page.keyboard.press("Enter");
  // The reply shows in the conversation and as the list preview.
  await expect(page.getByText(/Faturalar dahil 450–550/).first()).toBeVisible();
});

test("scrolling Discover keeps the detail tabs under the top bar, not over it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await openApp(page);
  await page.mouse.move(200, 500);
  await page.mouse.wheel(0, 1200);
  const tabs = page.getByRole("tablist").first();
  await expect(tabs).toBeVisible();
  const bar = page.getByRole("banner").first();
  // The tabs stick; their top edge must sit at the bar's bottom edge.
  await expect
    .poll(async () => {
      const [t, b] = await Promise.all([tabs.boundingBox(), bar.boundingBox()]);
      return Math.round(t!.y - (b!.y + b!.height));
    })
    .toBe(0);
});
