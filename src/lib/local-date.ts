/** Local calendar date (YYYY-MM-DD) as seen by the user's device. */
export function localDate(): string {
  return new Date().toLocaleDateString("en-CA");
}
