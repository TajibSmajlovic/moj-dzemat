export function requiredEnvironment(name: string): string {
  const value = process.env[name];

  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

/** Hides every other site from the browser, so a change or outage at Google cannot fail a test. */
export const LOCAL_ONLY_BROWSER = {
  args: ["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"],
};
