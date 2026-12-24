import { LOGO_SHAPES } from "#app/components/icons/logo-shapes";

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
}));

const LAUNCHED_KEY = "moj-dzemat-launched";

const INIT_SCRIPT = `
(() => {
  try {
    const installed = matchMedia("(display-mode: standalone)").matches;
    if (!installed || sessionStorage.getItem("${LAUNCHED_KEY}")) return;

    sessionStorage.setItem("${LAUNCHED_KEY}", "true");
    document.documentElement.dataset.launching = "true";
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
   Takes over from the plain green image the phone shows while it opens the app.
   It leaves by CSS alone, so it cannot stay on screen when a script fails.
 */
export function LaunchScreen() {
  return (
    <div aria-hidden="true" className="launch-screen" style={{ background: PWA_THEME_COLOR }}>
      <LaunchMark />
    </div>
  );
}

/** The logo as if a pen drew it: each part shows only where the line in its mask has passed. */
function LaunchMark() {
  return (
    <svg viewBox="0 0 512 512">
      <defs>
        <linearGradient
          id="launch-gold"
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="78"
          x2="0"
          y2="428"
        >
          <stop stopColor="#F6D893" />
          <stop offset="1" stopColor="#DBA340" />
        </linearGradient>
        <mask id="launch-dome">
          <path
            className="launch-line launch-dome"
            d="M72 418C52 330 95 270 165 225C215 192 250 170 257 108"
          />
          <path
            className="launch-line launch-dome"
            d="M440 418C460 330 417 270 347 225C297 192 262 170 255 108"
          />
        </mask>
        <mask id="launch-back-ribbon">
          <path className="launch-line launch-back-ribbon" d="M365 418C359 336 303 270 128 207" />
        </mask>
        <mask id="launch-front-ribbon">
          <path className="launch-line launch-front-ribbon" d="M147 418C153 336 209 270 384 207" />
        </mask>
      </defs>
      <g fill="url(#launch-gold)">
        <path mask="url(#launch-dome)" d={LOGO_SHAPES.dome} />
        <path className="launch-crescent" d={LOGO_SHAPES.crescent} />
      </g>
      <g fill="#FBF7EE">
        <g mask="url(#launch-back-ribbon)">
          <path d={LOGO_SHAPES.backRibbonFoot} />
          <path d={LOGO_SHAPES.backRibbonEnd} />
        </g>
        <path mask="url(#launch-front-ribbon)" d={LOGO_SHAPES.frontRibbon} />
      </g>
    </svg>
  );
}
