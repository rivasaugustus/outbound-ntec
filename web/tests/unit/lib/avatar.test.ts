import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Avatar, AvatarProvider, avatarUrl } from "@/components/app/Avatar";

const URLS: Record<string, string> = { ana: "https://lh3.googleusercontent.com/a/ana=s96-c" };
const html = (props: Parameters<typeof Avatar>[0], urls = URLS) =>
  renderToStaticMarkup(createElement(AvatarProvider, { urls, children: createElement(Avatar, props) }));

describe("avatarUrl", () => {
  it("own session photo first, then the member's, else none", () => {
    expect(avatarUrl(URLS, "ana", "https://own")).toBe("https://own");
    expect(avatarUrl(URLS, "ana")).toBe(URLS.ana);
    expect(avatarUrl(URLS, "bia")).toBeNull();
    expect(avatarUrl(URLS, null, null)).toBeNull();
    expect(avatarUrl(URLS, undefined, "")).toBeNull();
  });
});

describe("Avatar", () => {
  it("shows the Google photo without a referrer, lazily, at the initials' size", () => {
    const out = html({ memberId: "ana", name: "Ana Ribeiro" });
    expect(out).toContain(`src="${URLS.ana}"`);
    expect(out).toContain('referrerPolicy="no-referrer"');
    expect(out).toContain('loading="lazy"');
    expect(out).toContain("size-[26px]");
    expect(out).not.toContain("AR");
  });

  it("falls back to the initials with no photo, no member id, or outside the provider", () => {
    expect(html({ memberId: "bia", name: "Bia Souza" })).toContain(">BS<");
    expect(html({ name: "Carla Nunes", size: "lg" })).toMatch(/size-\[38px\].*>CN</);
    expect(renderToStaticMarkup(createElement(Avatar, { memberId: "ana", name: "Ana Ribeiro" }))).toContain(">AR<");
  });

  it("an explicit src (own photo on Aguardando / user menu) needs no member id", () => {
    expect(html({ src: "https://own", name: "Eu" }, {})).toContain('src="https://own"');
  });
});
