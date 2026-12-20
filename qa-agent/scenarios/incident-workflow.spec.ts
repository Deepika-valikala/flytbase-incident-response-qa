import { test, expect } from "@playwright/test";

test("incident owner creates incident and participant submits observation", async ({ page }) => {
  const incidentTitle = `QA Incident ${Date.now()}`;
  const observation = "Smoke detected near the north entrance";

await page.goto("/", { waitUntil: "domcontentloaded", timeout: 60000 });

  // Wait for the incident management panel.
  await expect(
    page.getByRole("heading", { name: "Incident Management" })
  ).toBeVisible();

  // Create an incident.
  await page.getByPlaceholder("Incident title").fill(incidentTitle);
  await page.getByPlaceholder("Incident location").fill("Test Warehouse");
  await page.getByPlaceholder("Description (optional)").fill("Automated QA scenario");

  await page.getByRole("button", { name: "Create incident" }).click();

  await expect(page.getByText("Incident created successfully.")).toBeVisible();

  // Capture the generated join token.
  const tokenElement = page.locator(".incident-share code");
  await expect(tokenElement).toBeVisible();
  const joinToken = (await tokenElement.textContent())?.trim();

  expect(joinToken).toBeTruthy();

  // Join as a participant.
  await page.getByPlaceholder("Incident join token").fill(joinToken!);
  await page.getByPlaceholder("Your name").fill("QA Participant");
  await page.getByRole("button", { name: "Join incident" }).click();

  await expect(page.getByText("Joined " + incidentTitle + " successfully.")).toBeVisible();

  // Submit an observation.
  await page.getByPlaceholder("What did you observe?").fill(observation);
  await page.getByPlaceholder("Location / area (optional)").fill("North entrance");
  await page.getByRole("button", { name: "Submit observation" }).click();

  // Verify the observation and timeline.
  await expect(page.getByText("Observation submitted.")).toBeVisible();
await expect(
  page.locator(".incident-entry").filter({ hasText: observation }).first()
).toBeVisible();
  await expect(page.getByText("OBSERVATION ADDED")).toBeVisible();
});
