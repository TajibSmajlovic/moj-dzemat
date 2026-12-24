import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PostFormSchema } from "#app/features/posts/post-schema";

describe("PostFormSchema", () => {
  const valid = {
    title: "Prva objava",
    slug: "prva-objava",
    type: "obavijest" as const,
    body: "Tijelo objave.",
  };

  it("accepts the form and leaves all unchecked options off", () => {
    expect(PostFormSchema.parse(valid)).toEqual({
      ...valid,
      slugSource: "manual",
      events: [],
      signups: null,
      publish: false,
      notifyOnPublish: false,
      featured: false,
      featuredUntil: null,
      pinned: false,
      pinnedUntil: null,
      projectId: null,
    });
  });

  it("rejects a slug with uppercase letters", () => {
    const result = PostFormSchema.safeParse({ ...valid, slug: "Prva-Objava" });

    const issue = result.error?.issues.find((item) => item.path[0] === "slug");

    expect(issue?.message).toMatch(/mala slova/);
  });

  it("rejects a slug with leading, trailing or consecutive dashes", () => {
    const badSlugs = ["-hello", "hello-", "foo--bar"];

    for (const slug of badSlugs) {
      expect(PostFormSchema.safeParse({ ...valid, slug }).success).toBe(false);
    }
  });

  it("rejects unknown post types", () => {
    const result = PostFormSchema.safeParse({ ...valid, type: "other" });

    expect(result.success).toBe(false);
  });

  it("rejects overly long titles", () => {
    const result = PostFormSchema.safeParse({
      ...valid,
      title: "x".repeat(201),
    });

    expect(result.success).toBe(false);
  });

  it("strips a publication date supplied by the editor", () => {
    const result = PostFormSchema.parse({ ...valid, publishedAt: "2026-04-17T15:30" });

    expect(result).not.toHaveProperty("publishedAt");
    expect(result.title).toBe("Prva objava");
  });

  describe("browser checkboxes", () => {
    it("accepts all four checked options together", () => {
      const options = PostFormSchema.parse({
        ...valid,
        publish: "on",
        pinned: "on",
        pinnedUntil: "none",
        featured: "on",
        featuredUntil: "none",
        notifyOnPublish: "on",
      });

      expect(options).toMatchObject({
        publish: true,
        pinned: true,
        featured: true,
        notifyOnPublish: true,
      });
    });

    it("keeps each checked option independent", () => {
      const unchecked = { publish: false, pinned: false, featured: false, notifyOnPublish: false };

      for (const name of Object.keys(unchecked)) {
        const result = PostFormSchema.parse({ ...valid, [name]: "on", [`${name}Until`]: "none" });

        expect(result).toMatchObject({ ...unchecked, [name]: true });
      }
    });

    it("rejects values other than 'on' or undefined", () => {
      for (const field of ["publish", "pinned", "featured", "notifyOnPublish"]) {
        for (const value of ["off", true, false, 1]) {
          const result = PostFormSchema.safeParse({ ...valid, [field]: value });

          expect(result.error?.issues[0]?.path).toEqual([field]);
        }
      }
    });
  });

  describe("highlight last days", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-09-10T10:00:00Z") });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("keeps a separate last day for each highlight", () => {
      const result = PostFormSchema.parse({
        ...valid,
        featured: "on",
        featuredUntil: "2026-09-13",
        pinned: "on",
        pinnedUntil: "none",
      });

      expect(result.featuredUntil).toEqual(new Date("2026-09-13T00:00:00Z"));
      expect(result.pinnedUntil).toBeNull();
    });

    it("asks for a last day when a highlight is on without one", () => {
      const result = PostFormSchema.safeParse({ ...valid, featured: "on" });

      expect(result.error?.issues).toMatchObject([
        { path: ["featuredUntil"], message: "Odaberite posljednji dan." },
      ]);
    });

    it("drops the last day of a highlight that is off", () => {
      const result = PostFormSchema.parse({ ...valid, featuredUntil: "2026-09-13" });

      expect(result).toMatchObject({ featured: false, featuredUntil: null });
    });
  });
});
