import { href } from "react-router";

import { expect, it, vi } from "vitest";

import { action } from "#app/routes/admin.prisutni";

import { createAdminSession, type AdminRouteContext } from "../../helpers/auth";
import { callAction, testUrl } from "../../helpers/route";

function checkIn(context: AdminRouteContext) {
  const response = callAction(action, {
    context,
    url: testUrl(href("/admin/prisutni")),
    formData: new FormData(),
  });

  return response.json();
}

it("counts each other account once until 60 seconds after its latest check-in", async () => {
  const first = await createAdminSession({ name: "Lejla" });
  const second = await createAdminSession({ name: " " });

  using clock = vi.spyOn(performance, "now").mockReturnValue(0);

  expect(await checkIn(first.context)).toEqual([]);
  clock.mockReturnValue(30_000);
  expect(await checkIn(first.context)).toEqual([]);
  expect(await checkIn(second.context)).toEqual([{ name: "Lejla", remainingMs: 60_000 }]);

  clock.mockReturnValue(89_999);
  expect(await checkIn(second.context)).toEqual([{ name: "Lejla", remainingMs: 1 }]);
  clock.mockReturnValue(90_000);
  expect(await checkIn(second.context)).toEqual([]);
  expect(await checkIn(first.context)).toEqual([{ name: null, remainingMs: 60_000 }]);
});
