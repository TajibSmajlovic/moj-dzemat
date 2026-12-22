import { ViewTransition, type ReactNode } from "react";

/**
   A photo that moves between a card and the top of the page it opens. Both
   sides name it by its address. The page always offers its photo, but a card
   only while its own page opens or closes, because two lists can show the
   same photo and would otherwise exchange it.
 */
export function MovingPhoto({
  src,
  moves = true,
  children,
}: {
  src: string;
  moves?: boolean;
  children: ReactNode;
}) {
  return (
    <ViewTransition name={moves ? src : "auto"} default="none" share="moving-photo">
      {children}
    </ViewTransition>
  );
}
