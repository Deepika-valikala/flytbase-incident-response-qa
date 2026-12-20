import { test, expect } from "@playwright/test";

test("QA agent verifies incident closure integrity", async ({ request }) => {

  // Create a fresh incident
  const created = await request.post(
    "http://localhost:4000/api/incidents",
    {
      data: {
        title: `Closure QA ${Date.now()}`,
        location: "QA Test Site",
        description: "Independent closure verification",
      },
    }
  );

  expect(created.ok()).toBeTruthy();

  const { incident } = await created.json();

  // Request incident closure
  const closed = await request.post(
    `http://localhost:4000/api/incidents/${incident.id}/close`
  );

  expect(closed.status()).toBe(200);

  // Verify actual stored status
  const response = await request.get(
    `http://localhost:4000/api/incidents/${incident.id}`
  );

  expect(response.ok()).toBeTruthy();

  const details = await response.json();

  const actualStatus = details.incident.status;
  const bugDetected = actualStatus !== "closed";

  console.log({
    scenario: "close-incident",
    expected: "closed",
    actual: actualStatus,
    bugDetected,
    timestamp: new Date().toISOString(),
  });

  expect(
    actualStatus,
    "A successfully closed incident must have closed status"
  ).toBe("closed");
});