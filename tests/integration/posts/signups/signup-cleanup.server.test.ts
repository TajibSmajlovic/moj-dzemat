import { expect, it } from "vitest";

import { addDaysToYmd, getTodayYmd } from "#app/lib/date";
import { loader } from "#app/root";
import { prisma } from "#app/server/db.server";

import { createEventSignup, createOpenEvent } from "../../../factories";
import { callLoader, testUrl } from "../../../helpers/route";

it("deletes old sign-ups when anyone opens any page", async () => {
  const { id: postId } = await createOpenEvent({ days: [addDaysToYmd(getTodayYmd(), -7)] });

  await createEventSignup({ postId });
  await callLoader(loader, { url: testUrl("/") });

  await expect.poll(() => prisma.eventSignup.count()).toBe(0);
});
