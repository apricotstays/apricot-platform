import { describe, expect, it } from "vitest";
import page from "../src/pages/stays/[slug].astro?raw";
import section from "../src/components/HomeModel.astro?raw";
import redirects from "../public/_redirects?raw";
import parts from "../src/assets/models/garden-cottage.json";

describe("Garden Cottage 3D model", () => {
  it("shows on the Garden Cottage page only", () => {
    expect(page).toContain('{p.slug === "garden-cottage" && <HomeModel />}');
  });

  it("is labelled as a model, not presented as the real home", () => {
    expect(section).toContain("This is a 3D model");
    expect(section).toContain("The photos show the real home.");
  });

  it("loads the 3D code only after the visitor asks for it", () => {
    expect(section).toContain('await import("../scripts/cottage-3d")');
    expect(section).not.toMatch(/^\s*import (?!type)[^;]*(three|cottage-3d)/m);
  });

  it("opens full screen from the share link", () => {
    expect(redirects).toMatch(/^\/cottage-3d\s+\/stays\/garden-cottage#3d\s+302$/m);
    expect(section).toContain('if (location.hash === "#3d") {');
  });

  it("ships model data the scene can read", () => {
    expect(parts.length).toBeGreaterThan(0);
    for (const p of parts) {
      // Int16 x,y,z for three corners per triangle: 18 bytes each.
      expect(atob(p.xyz).length % 18).toBe(0);
      expect(p.color).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
