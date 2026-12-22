import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { PostType } from "#generated/prisma/enums";
import { describe, expect, it } from "vitest";

import { PostTypeBadge } from "#app/features/posts/components/post-type-badge";
import {
  POST_TYPES,
  formatLatestPostsTitle,
  formatPostArchiveTitle,
  isPostType,
} from "#app/features/posts/post-type";

describe("post-type", () => {
  it("recognizes exactly the post types stored in the database", () => {
    const stored = Object.values(PostType);

    expect(POST_TYPES).toHaveLength(stored.length);
    expect(new Set(POST_TYPES)).toEqual(new Set(stored));
    for (const type of stored) expect(isPostType(type)).toBe(true);
  });

  it("renders a labelled badge with a decorative icon for each type", () => {
    for (const [type, label] of [
      ["obavijest", "Obavijest"],
      ["hutba", "Hutba"],
      ["sergija", "Sergija"],
      ["price", "Priča"],
      ["smrtovnica", "Smrtovnica"],
    ] as const) {
      const badge = renderToStaticMarkup(createElement(PostTypeBadge, { type }));

      expect(badge).toContain(label);
      expect(badge).toMatch(/<svg\b[^>]*aria-hidden="true"/);
    }
  });

  describe("formatPostArchiveTitle", () => {
    it("uses the generic archive title for all posts", () => {
      expect(formatPostArchiveTitle("all")).toBe("Sve objave");
    });

    it("uses the selected type plural in the archive title", () => {
      expect(formatPostArchiveTitle("obavijest")).toBe("Sve obavijesti");
      expect(formatPostArchiveTitle("hutba")).toBe("Sve hutbe");
      expect(formatPostArchiveTitle("sergija")).toBe("Sve sergije");
      expect(formatPostArchiveTitle("smrtovnica")).toBe("Sve smrtovnice");
      expect(formatPostArchiveTitle("price")).toBe("Sve priče");
    });
  });

  describe("formatLatestPostsTitle", () => {
    it("uses the generic latest title for all posts", () => {
      expect(formatLatestPostsTitle("all")).toBe("Najnovije objave");
    });

    it("uses the selected type plural in the latest title", () => {
      expect(formatLatestPostsTitle("obavijest")).toBe("Najnovije obavijesti");
      expect(formatLatestPostsTitle("hutba")).toBe("Najnovije hutbe");
      expect(formatLatestPostsTitle("sergija")).toBe("Najnovije sergije");
      expect(formatLatestPostsTitle("smrtovnica")).toBe("Najnovije smrtovnice");
      expect(formatLatestPostsTitle("price")).toBe("Najnovije priče");
    });
  });

  describe("isPostType", () => {
    it("rejects unknown strings", () => {
      expect(isPostType("nonsense")).toBe(false);
      expect(isPostType("")).toBe(false);
    });

    it("is case-sensitive (DB enum uses lowercase only)", () => {
      expect(isPostType("Hutba")).toBe(false);
      expect(isPostType("HUTBA")).toBe(false);
    });

    it("rejects non-string inputs", () => {
      expect(isPostType(undefined)).toBe(false);
      expect(isPostType(null)).toBe(false);
      expect(isPostType(0)).toBe(false);
      expect(isPostType({})).toBe(false);
      expect(isPostType([])).toBe(false);
      expect(isPostType(Symbol("hutba"))).toBe(false);
    });
  });
});
