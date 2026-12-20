import { test, expect } from "@playwright/test";

test("QA agent verifies observation persistence", async ({ request }) => {

  // Create incident
  const created = await request.post(
    "http://localhost:4000/api/incidents",
    {
      data: {
        title: `Observation Sync ${Date.now()}`,
        location: "QA Test Site",
        description: "Independent observation verification",
      },
    }
  );

  expect(created.ok()).toBeTruthy();

  const { incident } = await created.json();

  // Join as participant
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

  const { participant } = await joined.json();

  // Submit observation
  const observation = "Smoke detected near the east gate";

  const submitted = await request.post(
    `http://localhost:4000/api/incidents/${incident.id}/observations`,
    {
      data: {
        participantId: participant.id,
        accessToken: participant.accessToken,
        message: observation,
        location: "East gate",
      },
    }
  );

  expect(submitted.status()).toBe(201);

  // Verify persisted state
  const response = await request.get(
    `http://localhost:4000/api/incidents/${incident.id}`
  );

  expect(response.ok()).toBeTruthy();

  const details = await response.json();

  const saved = details.incident.observations.some(
    (item: { message: string }) =>
      item.message === observation
  );

  const bugDetected = !saved;

  console.log({
    scenario: "observation-sync",
    expected: "Observation persisted",
    actual: saved
      ? "Observation persisted"
      : "Observation missing",
    bugDetected,
    timestamp: new Date().toISOString(),
  });

  expect(
    saved,
    "A successfully submitted observation must be persisted"
  ).toBe(true);
});