import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Field } from "#app/components/forms/field";
import { PasswordField } from "#app/components/forms/password-field";
import { PublicAuthShell } from "#app/components/layout/auth-shell";
import { DzematLocationSection } from "#app/components/layout/dzemat-location-section";
import { PageMain } from "#app/components/layout/page-main";
import { RootErrorBoundary } from "#app/components/layout/root-error-boundary";
import { SegmentErrorBoundary } from "#app/components/layout/segment-error-boundary";
import { SiteFooter } from "#app/components/layout/site-footer";
import { SiteHeader } from "#app/components/layout/site-header";
import { Button } from "#app/components/ui/button";
import { ThemeToggle } from "#app/features/theme/components/theme-toggle";

import embed from "./fixtures/embed.html?url";
const meta = { title: "Layout", parameters: { layout: "fullscreen" } } satisfies Meta;

export default meta;

const nothingPublished = { showProjects: false, hasGuides: false };

export const Header: StoryObj = { render: () => <SiteHeader navigation={nothingPublished} /> };
export const Page: StoryObj = {
  render: () => (
    <>
      <SiteHeader navigation={nothingPublished} />
      <PageMain>
        <h1 className="font-display text-3xl">Naslov stranice</h1>
        <p className="mt-4">Primjer javnog sadržaja unutar zajedničkog okvira.</p>
      </PageMain>
      <SiteFooter />
    </>
  ),
};
export const Auth: StoryObj = {
  render: () => (
    <PublicAuthShell
      announcement={null}
      navigation={nothingPublished}
      eyebrow="Administracija"
      title="Dobro došli nazad"
      description="Pristup upravljanju sadržajem."
      panelTitle="Prijava"
    >
      <form onSubmit={(event) => event.preventDefault()} className="space-y-4">
        <Field label="Email" inputProps={{ type: "email", autoComplete: "email" }} />
        <PasswordField label="Lozinka" inputProps={{ autoComplete: "current-password" }} />
        <Button>Prijavi se</Button>
      </form>
    </PublicAuthShell>
  ),
};
export const MissingContent: StoryObj = {
  render: () => (
    <SegmentErrorBoundary
      error={{ status: 404, statusText: "Not Found", internal: false, data: null }}
    />
  ),
};
export const AdminFailure: StoryObj = {
  render: () => (
    <SegmentErrorBoundary
      error={{ status: 500, statusText: "Server Error", internal: false, data: null }}
      tone="admin"
      backTo="/admin"
      backLabel="Povratak u administraciju"
    />
  ),
};
export const RootFailure: StoryObj = {
  render: () => (
    <RootErrorBoundary
      error={{ status: 500, statusText: "Server Error", internal: false, data: null }}
    />
  ),
};
export const Location: StoryObj = {
  render: () => (
    <DzematLocationSection
      location={{
        query: "Grad",
        address: "Ulica primjera 1, Grad",
        mapsUrl: embed,
        directionsUrl: embed,
        embedUrl: embed,
      }}
    />
  ),
};
export const ThemeControl: StoryObj = {
  render: () => (
    <div className="p-6">
      <ThemeToggle />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button");
    const pressed = button.getAttribute("aria-pressed");

    await userEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAttribute("aria-pressed", pressed === "true" ? "false" : "true"),
    );
  },
};
export const HeaderWithProjects: StoryObj = {
  parameters: { demo: { path: "/projekti" } },
  render: () => <SiteHeader navigation={{ showProjects: true, hasGuides: true }} />,
};
export const MobileHeader: StoryObj = {
  globals: { viewport: { value: "mobile", isRotated: false } },
  render: () => <SiteHeader navigation={nothingPublished} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const navigation = canvas.getByRole("navigation", { name: "Mobilna navigacija" });

    await expect(within(navigation).getAllByRole("link")).toHaveLength(4);
    await expect(canvas.getByRole("link", { name: "Prijava za administratore" })).toHaveAttribute(
      "href",
      "/prijava",
    );
    await userEvent.click(within(navigation).getByRole("link", { name: "Kontakt" }));
    await waitFor(() =>
      expect(within(navigation).getByRole("link", { name: "Kontakt" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );
  },
};
