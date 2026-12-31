export function sessionCookieSecure(nodeEnv: string | undefined, testMode: string | undefined, requestHost: string | null | undefined): boolean {
  const host = requestHost?.toLowerCase();
  const localTestHost = host === "localhost:3000" || host === "127.0.0.1:3000";
  return nodeEnv === "production" && !(testMode === "1" && localTestHost);
}

export function sessionCookieNameFor(testMode: string | undefined): string {
  return testMode === "1" ? "poems-test-session" : "__Host-poems-session";
}
