import { test } from '@playwright/test';

// C: Native Playwright. Define the actual authorized Vikunja UI journey,
// fresh synthetic fixture, browser refresh, and authenticated state read.
// Assert the correct business contract: exactly one saved task, correct
// title/marker, creator and project. Handle missing required read honestly.
//
// This is intentionally NOT a completed solution. Keep all application
// credentials out of the code, reports and repository.
test('C: participant-implemented business outcome check', async () => {
  throw new Error('UNIMPLEMENTED: write the native Playwright outcome check during the timed study');
});
