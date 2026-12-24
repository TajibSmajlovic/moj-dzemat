import { PWA_THEME_COLOR } from "./pwa-config";

/**
   Android builds its launch image from the manifest. An iPhone shows one only if
   its size matches the screen exactly: width and height in points, then pixels per point.
 */
const IPHONE_SCREENS: [width: number, height: number, ratio: number][] = [
  [375, 667, 2], // SE, 8
  [414, 736, 3], // 8 Plus
  [375, 812, 3], // X, XS, 11 Pro, 12 mini, 13 mini
  [414, 896, 2], // XR, 11
  [414, 896, 3], // XS Max, 11 Pro Max
  [390, 844, 3], // 12, 13, 14, 16e, 17e
  [428, 926, 3], // 12 Pro Max, 13 Pro Max, 14 Plus
  [393, 852, 3], // 14 Pro, 15, 16
  [430, 932, 3], // 14 Pro Max, 15 Plus, 16 Plus
  [402, 874, 3], // 16 Pro, 17, 18 Pro
  [420, 912, 3], // Air
  [440, 956, 3], // 16 Pro Max, 17 Pro Max, 18 Pro Max
];

export const PWA_LAUNCH_IMAGES = IPHONE_SCREENS.map(([width, height, ratio]) => ({
  href: `/launch/${width * ratio}x${height * ratio}.png`,
  media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
  width: width * ratio,
  height: height * ratio,
  ratio,
}));

const LAUNCHED_KEY = "moj-dzemat-launched";

const INIT_SCRIPT = `
(() => {
  try {
    const installed = matchMedia("(display-mode: standalone)").matches;
    if (!installed || sessionStorage.getItem("${LAUNCHED_KEY}")) return;

    sessionStorage.setItem("${LAUNCHED_KEY}", "true");
    const root = document.documentElement;
    root.dataset.launching = "true";
    // iOS reports the size of the upright screen even when the device lies on its side.
    if (screen.width === innerWidth) {
      root.style.setProperty("--status-bar", screen.height - innerHeight + "px");
    }
  } catch {
  }
})();
`.trim();

/** Marks the first page of an installed app before anything is painted. */
export function LaunchScreenInitScript() {
  // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- static inline script
  return <script dangerouslySetInnerHTML={{ __html: INIT_SCRIPT }} />;
}

/**
   Continues the still image the phone shows while it opens the installed app.
   It leaves by CSS alone, so it cannot stay on screen when a script fails.
 */
export function LaunchScreen() {
  return (
    <div aria-hidden="true" className="launch-screen" style={{ background: PWA_THEME_COLOR }}>
      <LaunchMark />
    </div>
  );
}

/** The people from `public/logo.svg`, each one apart so that they can move. */
export function LaunchMark() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="#FBF7EE">
      <defs>
        <linearGradient id="launch-gold" x2="0" y2="1">
          <stop stopColor="#F2CF86" />
          <stop offset="1" stopColor="#C98E2B" />
        </linearGradient>
        <radialGradient id="launch-glow">
          <stop stopColor="#F2CF86" stopOpacity="0.75" />
          <stop offset="1" stopColor="#F2CF86" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle
        className="launch-glow"
        fill="url(#launch-glow)"
        opacity="0"
        cx="256"
        cy="157.28"
        r="150"
      />
      <g className="launch-person" style={{ animationDelay: "140ms" }}>
        <path d="M55.68 389.39V340.85C55.68 301.75 103.73 297.22 130.8 264.19C139.63 274.97 150.7 282.72 161.62 289.62V389.39H55.68Z" />
        <circle cx="130.8" cy="225.66" r="27.93" />
      </g>
      <g className="launch-person" style={{ animationDelay: "250ms" }}>
        <path d="M173.17 389.39V287.01C173.17 243.96 226.14 238.95 256 202.55C285.86 238.95 338.83 243.96 338.83 287.01V389.39H286.82V321.97C286.81 302.22 274.52 284.55 256 277.67C237.48 284.55 225.19 302.22 225.18 321.97V389.39H173.17Z" />
        <circle fill="url(#launch-gold)" cx="256" cy="157.28" r="34.67" />
      </g>
      <g className="launch-person" style={{ animationDelay: "360ms" }}>
        <path d="M350.38 389.39V289.62C361.3 282.72 372.37 274.97 381.2 264.19C408.27 297.22 456.32 301.75 456.32 340.85V389.39H350.38Z" />
        <circle cx="381.2" cy="225.66" r="27.93" />
      </g>
    </svg>
  );
}
