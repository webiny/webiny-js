import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { SettingsCascade } from "~/api/features/SettingsCascade/abstractions.js";
import { TestModelTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestEntryTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestOverrideNodeType } from "~tests/helpers/settings.js";

const getCascade = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestModelTemplateSettingsField);
            c.register(TestEntryTemplateSettingsField);
            c.register(TestOverrideNodeType);
        }
    }).handle();
    return container.resolve(SettingsCascade);
};

const settings = {
    global: { baseUrl: "https://a.com", trailingSlash: "add" },
    languages: { de: { baseUrl: "https://a.de" } }
};

describe("SettingsCascade", () => {
    it("resolves language over global", async () => {
        const cascade = await getCascade();
        const r = cascade.forMenu({ settings, menuSettings: {}, language: "de" });
        expect(r.value("baseUrl")).toBe("https://a.de");
        expect(r.source("baseUrl")).toBe("language");
        expect(r.value("trailingSlash")).toBe("add");
        expect(r.source("trailingSlash")).toBe("global");
    });

    it("resolves menu over language", async () => {
        const cascade = await getCascade();
        const r = cascade.forMenu({
            settings,
            menuSettings: { baseUrl: "https://menu.com" },
            language: "de"
        });
        expect(r.value("baseUrl")).toBe("https://menu.com");
        expect(r.source("baseUrl")).toBe("menu");
    });

    it("has no language level without a language", async () => {
        const cascade = await getCascade();
        const r = cascade.forMenu({ settings, menuSettings: {} });
        expect(r.value("baseUrl")).toBe("https://a.com");
        expect(r.levels.map(l => l.level)).toEqual(["menu", "global"]);
    });

    it("has no language level when languages[code] is missing", async () => {
        const cascade = await getCascade();
        const r = cascade.forMenu({ settings, menuSettings: {}, language: "constructor" });
        expect(r.levels.map(l => l.level)).toEqual(["menu", "global"]);
    });

    it("ignores invalid values and unknown keys", async () => {
        const cascade = await getCascade();
        const r = cascade.forMenu({
            settings,
            menuSettings: { trailingSlash: "always", ghost: 1 },
            language: "de"
        });
        expect(r.value("trailingSlash")).toBe("add");
        expect(r.source("trailingSlash")).toBe("global");
        expect(r.value("ghost")).toBeUndefined();
    });

    it("resolves per leaf for wildcard fields", async () => {
        const cascade = await getCascade();
        const r = cascade.forMenu({
            settings: {
                global: { "cms.models.a.entryUrlTemplate": "/a/{x}" },
                languages: { de: { "cms.models.b.entryUrlTemplate": "/b/{x}" } }
            },
            menuSettings: {},
            language: "de"
        });
        expect(r.value("cms.models.a.entryUrlTemplate")).toBe("/a/{x}");
        expect(r.source("cms.models.a.entryUrlTemplate")).toBe("global");
        expect(r.value("cms.models.b.entryUrlTemplate")).toBe("/b/{x}");
        expect(r.source("cms.models.b.entryUrlTemplate")).toBe("language");
    });

    it("adds a node level from listed overrides only", async () => {
        const cascade = await getCascade();
        const menu = cascade.forMenu({ settings, menuSettings: {} });
        const node = {
            id: "node-001",
            type: "testOverride",
            overrides: { entryUrlTemplate: "/n/{x}", other: 1 }
        } as unknown as NavigationMenuNode;
        const r = cascade.forNode(menu, node);
        expect(r.value("cms.entryUrlTemplate")).toBe("/n/{x}");
        expect(r.source("cms.entryUrlTemplate")).toBe("node");
        expect(Object.keys(r.levels[0].values)).toEqual(["cms.entryUrlTemplate"]);
        expect(r.value("baseUrl")).toBe("https://a.com");
    });

    it("adds no node level for unknown types or no overrides", async () => {
        const cascade = await getCascade();
        const menu = cascade.forMenu({ settings, menuSettings: {} });
        const unknownType = {
            id: "node-001",
            type: "nope",
            overrides: { a: 1 }
        } as unknown as NavigationMenuNode;
        const none = { id: "node-002", type: "testOverride" } as unknown as NavigationMenuNode;
        expect(cascade.forNode(menu, unknownType).levels).toHaveLength(2);
        expect(cascade.forNode(menu, none).levels).toHaveLength(2);
    });
});
