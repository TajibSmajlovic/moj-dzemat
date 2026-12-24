export function requiredEnvironment(name: string): string {
  const value = process.env[name];

  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

// Hides every other site from the browser, so a change or outage at Google cannot fail a test.
const browserArguments = ["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"];

// Linux keeps room beside the page for scrollbars, and macOS draws them over the page. Without
// this, a page can fit on a Mac and be too wide on GitHub. The flag replaces Playwright's own
// `--disable-features`, so it repeats the two features from there that affect how pages load.
if (process.platform === "darwin") {
  browserArguments.push("--disable-features=OverlayScrollbar,PaintHolding,HttpsUpgrades");
}

export const TEST_BROWSER = { args: browserArguments };
