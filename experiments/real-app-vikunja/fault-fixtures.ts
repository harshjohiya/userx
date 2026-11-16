import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { BASE, type Account, type Journey, type Observation, observeVikunja } from './vikunja.ts';

export type FaultMode = 'duplicate' | 'missing';
export type SeedResult = {
  mode: FaultMode;
  beforeCount: number;
  afterCount: number;
  originalTaskId: string;
  alteredTaskId: string | null;
  mutationHttpStatus: number;
};

function authorized(account: Account) {
  return { Authorization: `Bearer ${account.token}` };
}

export async function seedControlledFault(
  request: APIRequestContext, account: Account, project: Journey, mode: FaultMode,
): Promise<SeedResult> {
  // First prove that a real, authorized read observes exactly one task before
  // the deliberate mutation. Do not infer commit from a UI toast or response.
  const before = await request.get(`${BASE}/api/v1/projects/${project.projectId}/tasks`, {
    headers: authorized(account),
  });
  expect(before.status(), 'Mutation precondition: authenticated read').toBe(200);
  const original: unknown = await before.json();
  if (!Array.isArray(original)) throw new Error('Mutation precondition: invalid task list');
  const matching = original.filter((task: unknown) => task && typeof task === 'object' &&
    'title' in task && task.title === project.title);
  if (matching.length !== 1 || !Number.isSafeInteger(matching[0].id)) {
    throw new Error(`Mutation precondition: expected exactly one original task, got ${matching.length}`);
  }
  const originalTaskId = String(matching[0].id);
  let mutationHttpStatus: number;
  let alteredTaskId: string | null = null;

  if (mode === 'duplicate') {
    // Uses Vikunja's real create API to persist a second exact-title record.
    // This is a researcher-induced fixture corruption, NOT a Vikunja bug.
    const inserted = await request.put(`${BASE}/api/v1/projects/${project.projectId}/tasks`, {
      headers: authorized(account),
      data: { title: project.title, project_id: Number(project.projectId) },
    });
    mutationHttpStatus = inserted.status();
    expect([200, 201], 'Test-only duplicate creation must succeed').toContain(mutationHttpStatus);
    const result: unknown = await inserted.json();
    if (!result || typeof result !== 'object' || !('id' in result) ||
        !Number.isSafeInteger(result.id)) throw new Error('Create API gave no valid second task ID');
    alteredTaskId = String(result.id);
    if (alteredTaskId === originalTaskId) throw new Error('Second task unexpectedly reused first task ID');
  } else {
    // Deletes only the synthetic task from its private disposable account.
    const removed = await request.delete(`${BASE}/api/v1/tasks/${originalTaskId}`, {
      headers: authorized(account),
    });
    mutationHttpStatus = removed.status();
    expect([200, 204], 'Test-only task deletion must succeed').toContain(mutationHttpStatus);
  }

  // Require an independently fetched authorized read BEFORE browser refresh.
  const after = await request.get(`${BASE}/api/v1/projects/${project.projectId}/tasks`, {
    headers: authorized(account),
  });
  expect(after.status(), 'Mutation must be visible to the real-app read endpoint').toBe(200);
  const altered: unknown = await after.json();
  if (!Array.isArray(altered)) throw new Error('Mutation verification: malformed task list');
  const matches = altered.filter((task: unknown) => task && typeof task === 'object' &&
    'title' in task && task.title === project.title);
  const expectedCount = mode === 'duplicate' ? 2 : 0;
  if (matches.length !== expectedCount) {
    throw new Error(`Mutation not exercised: expected ${expectedCount} saved tasks, found ${matches.length}`);
  }
  if (mode === 'duplicate') {
    const ids = new Set(matches.map(task => task.id));
    if (!ids.has(Number(originalTaskId)) || !ids.has(Number(alteredTaskId)) || ids.size !== 2) {
      throw new Error('Mutation verification: distinct original and new task IDs not both stored');
    }
  }
  return { mode, beforeCount: 1, afterCount: matches.length, originalTaskId,
    alteredTaskId, mutationHttpStatus };
}

export async function observeAfterFault(
  page: Page, request: APIRequestContext, account: Account, project: Journey, mode: FaultMode,
): Promise<Observation> {
  await page.reload();
  const expectedCount = mode === 'duplicate' ? 2 : 0;
  // Establish UI loading completion explicitly rather than sampling
  // a transient empty list immediately after navigation.
  await expect(page.locator('.list-view__add-task textarea')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.single-task a.task-link').filter({ hasText: project.title }))
    .toHaveCount(expectedCount, { timeout: 20_000 });
  return observeVikunja(page, request, account, project);
}
