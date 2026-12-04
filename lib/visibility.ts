import "server-only";
import { env } from "@/lib/env";

/**
 * Test data (rows with is_test_data = true: seeded demo courses, trainers, reviews, schools...)
 * is hidden from every public page. Set SHOW_TEST_DATA=true only for local development and CI,
 * where the automated tests run against the seeded demo data.
 * Admin pages are unaffected: staff still see (and can delete) test rows.
 */
export const showTestData = () => env().SHOW_TEST_DATA === "true";

/** Drop test rows from a public list. */
export function publicRows<T extends { is_test_data?: boolean | null }>(rows: T[] | null | undefined): T[] {
  const list = rows ?? [];
  return showTestData() ? list : list.filter((r) => !r.is_test_data);
}

/** A single public row, or null when it is test data (so its page 404s). */
export function publicRow<T extends { is_test_data?: boolean | null }>(row: T | null | undefined): T | null {
  if (!row) return null;
  return !showTestData() && row.is_test_data ? null : row;
}
