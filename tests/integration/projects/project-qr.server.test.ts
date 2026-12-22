import decodeQR from "qr/decode.js";
import sharp from "sharp";
import { expect, it } from "vitest";

import { loader } from "#app/routes/admin.projekti.$id_.qr";

import { createProject } from "../../factories";
import { expectData } from "../../helpers/action-result";
import { createAdminSession } from "../../helpers/auth";
import { callLoader, testUrl } from "../../helpers/route";

async function qrPage(id: string) {
  const { context } = await createAdminSession();

  return expectData(await callLoader(loader, { url: testUrl("/"), params: { id }, context }));
}

it("prints a code that scans to the public address", async () => {
  const { id } = await createProject({ slug: "izgradnja-divanhane" });
  const { poster } = await qrPage(id);
  const { data, info } = await sharp(Buffer.from(poster?.svg ?? ""), { density: 300 })
    .resize(600, 600, { kernel: "nearest" })
    .flatten({ background: "#ffffff" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const scanned = decodeQR({ width: info.width, height: info.height, data: new Uint8Array(data) });

  expect(new URL(scanned).pathname).toBe("/projekti/izgradnja-divanhane");
  expect(scanned).toBe(poster?.url);
});

it("offers no code while the address of a draft can change", async () => {
  const { id } = await createProject({ visibility: "draft" });

  expect(await qrPage(id)).toEqual({ id, poster: null, isPublic: false });
});
