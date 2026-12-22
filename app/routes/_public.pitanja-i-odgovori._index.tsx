import { href, redirect } from "react-router";

import type { Route } from "./+types/_public.pitanja-i-odgovori._index";

/** Questions moved into the guide. Shared links and saved bookmarks still open them. */
export function loader({ url }: Route.LoaderArgs) {
  return redirect(`${href("/vodic")}${url.search}`, { status: 301 });
}
