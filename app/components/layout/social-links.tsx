import { FacebookIcon } from "#app/components/icons/facebook-icon";
import { YouTubeIcon } from "#app/components/icons/youtube-icon";
import { Button } from "#app/components/ui/button";
import { SOCIAL_LINKS, type SocialLinkPlatform } from "#app/lib/social-links";

const icons = { facebook: FacebookIcon, youtube: YouTubeIcon } satisfies Record<
  SocialLinkPlatform,
  typeof FacebookIcon
>;

export function SocialLinks({ headerButton }: { headerButton?: string }) {
  if (!SOCIAL_LINKS.length) return null;

  return (
    <nav
      aria-label="Društvene mreže"
      className={
        headerButton
          ? "hidden items-center gap-1 xl:flex"
          : "mt-3 flex flex-wrap items-center justify-center gap-4 sm:justify-start xl:hidden"
      }
    >
      {SOCIAL_LINKS.map(({ platform, href, label }) => {
        const Icon = icons[platform];

        return (
          <Button
            key={platform}
            asChild
            variant={headerButton ? "outline" : "link"}
            size={headerButton ? "icon" : "default"}
            className={headerButton ?? "min-h-11 px-0"}
          >
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              title={label}
              aria-label={label}
            >
              <Icon className={headerButton ? "size-4" : "size-5"} />
              {!headerButton && label}
            </a>
          </Button>
        );
      })}
    </nav>
  );
}
