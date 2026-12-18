import type { Page } from "@playwright/test";

/**
   Renders a fictional poster to a JPEG at test time, so no photo of a real
   poster is committed. The layout copies the printed obituaries the reader
   was built for: an announcement line, the name in large type, then the
   death and funeral lines.
 */
export async function renderPoster(page: Page, lines: { text: string; size: number }[]) {
  const posterPage = await page.context().newPage();

  try {
    await posterPage.setViewportSize({ width: 1420, height: 1000 });
    await posterPage.setContent(
      `<body style="margin:0;padding-top:110px;background:#fff;color:#111;font-family:Georgia,serif;text-align:center">${lines
        .map(
          ({ text, size }) =>
            `<p style="margin:0 0 ${size}px;font-size:${size}px;font-weight:${size > 40 ? 700 : 400}">${text}</p>`,
        )
        .join("")}</body>`,
    );

    return await posterPage.screenshot({ type: "jpeg", quality: 90 });
  } finally {
    await posterPage.close();
  }
}

export const FICTIONAL_OBITUARY_LINES = [
  { text: "DUBOKO OŽALOŠĆENI OBAVJEŠTAVAMO RODBINU, KOMŠIJE I PRIJATELJE", size: 30 },
  { text: "DA JE NAŠ DRAGI", size: 30 },
  { text: "BEĆIREVIĆ (Salih) hadži ADEM", size: 64 },
  { text: "PRESELIO NA AHIRET DANA 07.10.2026. GODINE U 79. GODINI ŽIVOTA.", size: 30 },
  { text: "DŽENAZA ĆE SE KLANJATI U PETAK 09.10.2026. GODINE U 13:30 SATI.", size: 30 },
  { text: "OŽALOŠĆENI: Supruga Emina, sinovi Salko i Hamid", size: 26 },
];

export const FICTIONAL_ANNOUNCEMENT_LINES = [
  { text: "MEVLUD", size: 80 },
  { text: "u džamiji u Donjim Moštrama", size: 40 },
  { text: "Petak, 19. decembra u 19 sati", size: 40 },
];
