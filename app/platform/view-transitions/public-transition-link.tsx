import { useEffect, useState, type MouseEvent, type Ref } from "react";
import {
  createPath,
  Link,
  type LinkProps,
  useLocation,
  useNavigation,
  useResolvedPath,
} from "react-router";

import { useOptionalPublicViewTransition } from "#app/platform/view-transitions/public-view-transition-provider";

type PublicTransitionLinkProps = Omit<
  LinkProps,
  "download" | "reloadDocument" | "viewTransition"
> & {
  ref?: Ref<HTMLAnchorElement>;
};

export function PublicTransitionLink({
  onClick,
  relative,
  target,
  to,
  ...props
}: PublicTransitionLinkProps) {
  const location = useLocation();
  const navigation = useNavigation();
  const resolved = useResolvedPath(to, { relative });
  const transition = useOptionalPublicViewTransition();
  const currentUrl = createPath(location);
  const targetUrl = createPath(resolved);
  const alreadyAtDestination = currentUrl === targetUrl;
  const pending =
    navigation.state === "loading" &&
    !navigation.formMethod &&
    createPath(navigation.location) === targetUrl;
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    if (!pending) return;

    return () => setPressed(false);
  }, [pending]);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (!shouldHandleTransitionClick(event, target)) return;

    if (pending) {
      event.preventDefault();

      return;
    }

    if (alreadyAtDestination) return;

    setPressed(true);
    transition?.beginSection(targetUrl, event.currentTarget.id);
  };

  return (
    <Link
      {...props}
      data-public-link=""
      // Other links can lead to the same page. Only the pressed one reacts.
      aria-busy={(pressed && pending) || undefined}
      to={to}
      relative={relative}
      target={target}
      onClick={handleClick}
    />
  );
}

function shouldHandleTransitionClick(
  event: Pick<
    MouseEvent<HTMLAnchorElement>,
    "button" | "defaultPrevented" | "metaKey" | "altKey" | "ctrlKey" | "shiftKey"
  >,
  target?: string,
): boolean {
  return (
    event.button === 0 &&
    !event.defaultPrevented &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    (!target || target === "_self")
  );
}
