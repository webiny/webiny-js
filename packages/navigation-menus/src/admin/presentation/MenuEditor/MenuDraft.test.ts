import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import { MenuDraft } from "./MenuDraft.js";

const createMenu = (title: string, settings: Record<string, unknown>): MenuRevisionData => ({
    id: "main#0001",
    menuId: "main",
    version: 1,
    status: "draft",
    locked: false,
    title,
    language: null,
    tree: [],
    settings,
    savedOn: "2026-12-04T10:00:00.000Z",
    savedBy: null
});

const adopted = (): MenuDraft => {
    const draft = new MenuDraft();
    draft.adopt(createMenu("Main menu", { baseUrl: "https://a.io", trailingSlash: true }));
    return draft;
};

const keyLabel = (key: string): string => key;

describe("MenuDraft", () => {
    it("is clean after adopt, with the menu's title and settings", () => {
        const draft = adopted();

        expect(draft.dirty).toBe(false);
        expect(draft.title).toBe("Main menu");
        expect(draft.settings).toEqual({ baseUrl: "https://a.io", trailingSlash: true });
        expect(draft.saveFields()).toEqual({});
        expect(draft.edits(keyLabel)).toEqual([]);
    });

    it("is dirty after a title change and clean again when the title is restored", () => {
        const draft = adopted();

        draft.setTitle("Header");
        expect(draft.dirty).toBe(true);

        draft.setTitle("Main menu");
        expect(draft.dirty).toBe(false);
    });

    it("is dirty after a setting change or removal and clean again when restored", () => {
        const draft = adopted();

        draft.setSetting("baseUrl", "https://b.io");
        expect(draft.dirty).toBe(true);
        draft.setSetting("baseUrl", "https://a.io");
        expect(draft.dirty).toBe(false);

        draft.removeSetting("trailingSlash");
        expect(draft.dirty).toBe(true);
        expect(draft.settings).toEqual({ baseUrl: "https://a.io" });
        draft.setSetting("trailingSlash", true);
        expect(draft.dirty).toBe(false);

        draft.setSetting("cms.entryUrlTemplate", "/{slug}");
        expect(draft.dirty).toBe(true);
        draft.removeSetting("cms.entryUrlTemplate");
        expect(draft.dirty).toBe(false);
    });

    it("compares setting values by structure", () => {
        const draft = new MenuDraft();
        draft.adopt(createMenu("Main menu", { list: ["a", "b"] }));

        draft.setSetting("list", ["a", "b"]);

        expect(draft.dirty).toBe(false);
    });

    it("adoptLoaded keeps the working values and stays dirty", () => {
        const draft = adopted();
        draft.setTitle("Header");
        draft.setSetting("baseUrl", "https://b.io");

        draft.adoptLoaded(createMenu("Published menu", { baseUrl: "https://c.io" }));

        expect(draft.title).toBe("Header");
        expect(draft.settings).toEqual({ baseUrl: "https://b.io", trailingSlash: true });
        expect(draft.dirty).toBe(true);
        expect(draft.saveFields()).toEqual({
            title: "Header",
            settings: { baseUrl: "https://b.io", trailingSlash: true }
        });
    });

    it("adoptLoaded of the working values makes it clean", () => {
        const draft = adopted();
        draft.setTitle("Header");

        draft.adoptLoaded(createMenu("Header", { baseUrl: "https://a.io", trailingSlash: true }));

        expect(draft.dirty).toBe(false);
    });

    it("adopt replaces the working values", () => {
        const draft = adopted();
        draft.setTitle("Header");

        draft.adopt(createMenu("Saved menu", {}));

        expect(draft.title).toBe("Saved menu");
        expect(draft.settings).toEqual({});
        expect(draft.dirty).toBe(false);
    });

    it("saveFields holds only the title when only the title changed", () => {
        const draft = adopted();
        draft.setTitle("Header");

        expect(draft.saveFields()).toEqual({ title: "Header" });
    });

    it("saveFields holds the whole settings map when only a setting changed", () => {
        const draft = adopted();
        draft.setSetting("baseUrl", "https://b.io");

        expect(draft.saveFields()).toEqual({
            settings: { baseUrl: "https://b.io", trailingSlash: true }
        });
    });

    it("edits list the title, then the changed settings by label", () => {
        const draft = adopted();
        draft.setTitle("Header");
        draft.setSetting("baseUrl", "https://b.io");
        draft.removeSetting("trailingSlash");
        draft.setSetting("cms.entryUrlTemplate", "/{slug}");

        expect(draft.edits(keyLabel)).toEqual([
            { nodeId: null, title: "Menu title", description: "Title: Header" },
            {
                nodeId: null,
                title: "Menu settings",
                description: "baseUrl changed; trailingSlash changed; cms.entryUrlTemplate changed"
            }
        ]);
    });

    it("edits name a setting with the given label", () => {
        const draft = adopted();
        draft.setSetting("baseUrl", "https://b.io");

        expect(draft.edits(key => `Label ${key}`)).toEqual([
            { nodeId: null, title: "Menu settings", description: "Label baseUrl changed" }
        ]);
    });

    it("reset empties the draft and makes it clean", () => {
        const draft = adopted();
        draft.setTitle("Header");

        draft.reset();

        expect(draft.title).toBe("");
        expect(draft.settings).toEqual({});
        expect(draft.dirty).toBe(false);
    });
});
