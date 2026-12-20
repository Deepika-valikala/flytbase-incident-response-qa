import { test, expect } from "@playwright/test";

test("QA agent verifies participant join integrity", async ({ request }) => {

  // Create a fresh incident
  const created = await request.post(
    "http://localhost:4000/api/incidents",
    {
      data: {
        title: `Duplicate Detection ${Date.now()}`,
        location: "QA Test Site",
        description: "Independent QA verification",
      },
    }
  );

  expect(created.ok()).toBeTruthy();

  const { incident } = await created.json();

  // Join exactly once
  const joined = await request.post(
    "http://localhost:4000/api/incidents/join",
    {
      data: {
        token: incident.joinToken,
        name: "QA Agent",
      },
    }
  );

  expect(joined.ok()).toBeTruthy();

  // Inspect the application state
  const response = await request.get(
    `http://localhost:4000/api/incidents/${incident.id}`
  );

  expect(response.ok()).toBeTruthy();

  const details = await response.json();
  const count = details.incident.participants.length;

  const bugDetected = count !== 1;

  // Record evidence
  console.log({
    scenario: "duplicate-join",
    expectedParticipants: 1,
    actualParticipants: count,
    bugDetected,
    timestamp: new Date().toISOString(),
  });

  // Verify expected application behaviour
  expect(count, "One join must create exactly one participant")
    .toBe(1);
});