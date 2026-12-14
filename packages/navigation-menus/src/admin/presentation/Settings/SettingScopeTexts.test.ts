import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SettingScopeTexts } from "./SettingScopeTexts.js";
import type { SettingsScope } from "./SettingsScope.js";

const siteWide: SettingsScope = { level: "global", language: null, label: "site-wide" };
const german: SettingsScope = { level: "language", language: "de", label: "German" };
const menu: SettingsScope = { level: "menu", language: "de", label: "this menu" };
const node: SettingsScope = { level: "node", language: "de", label: "this node" };

describe("SettingScopeTexts", () => {
    it("has no tag or action site-wide", () => {
        const texts = SettingScopeTexts.from(siteWide);
        expect(texts.setTag).toBeNull();
        expect(texts.setAction).toBeNull();
        expect(texts.inheritedAction).toBeNull();
        expect(texts.notSetTag).toEqual({ text: "Not set", variant: "neutral-light" });
    });

    it("reads the language table row", () => {
        const texts = SettingScopeTexts.from(german);
        expect(texts.setTag).toEqual({ text: "Set for German", variant: "accent-light" });
        expect(texts.setAction).toBe("Use site-wide");
        expect(texts.inheritedAction).toBe("Set for German");
        expect(texts.inheritedTag("site-wide")).toEqual({
            text: "From site-wide",
            variant: "neutral-light"
        });
    });

    it("reads the menu table row", () => {
        const texts = SettingScopeTexts.from(menu);
        expect(texts.setTag).toEqual({ text: "Set for this menu", variant: "accent-light" });
        expect(texts.setAction).toBe("Reset");
        expect(texts.inheritedAction).toBe("Override for this menu");
        expect(texts.inheritedTag("German").text).toBe("From German");
    });

    it("reads the node table row", () => {
        const texts = SettingScopeTexts.from(node);
        expect(texts.setTag).toEqual({ text: "Overridden on this node", variant: "accent-light" });
        expect(texts.setAction).toBe("Use inherited");
        expect(texts.inheritedAction).toBe("Override on this node");
        expect(texts.inheritedTag("this menu").text).toBe("From this menu");
        expect(texts.notSetTag.text).toBe("Not set");
    });
});
