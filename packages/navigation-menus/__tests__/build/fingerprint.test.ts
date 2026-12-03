import { describe, it, expect } from "vitest";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestTemplateSettingsField } from "~tests/helpers/settings.js";
import {
    TestLinkNodeType,
    TestListNodeType,
    TestExtraNodeType
} from "~tests/helpers/buildNodeTypes.js";
import { BuildFingerprint } from "~/api/features/BuildFingerprint/abstractions.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";

const identity = { id: "id-12345678", displayName: "John Doe", type: "admin" };

const menuOf = (tree: NavigationMenuNode[]): NavigationMenu => ({
    id: "menu-1#0001",
    menuId: "menu-1",
    version: 1,
    status: "published",
    locked: true,
    title: "Main",
    tree,
    settings: {},
    systemStamp: null,
    savedOn: "2026-12-03T00:00:00.000Z",
    createdOn: "2026-12-03T00:00:00.000Z",
    savedBy: identity,
    createdBy: identity
});

const link = (id: string, model: string): NavigationMenuNode => ({
    id,
    type: "testLink",
    title: id,
    data: { url: "/a", ref: id, model },
    extensions: {},
    children: []
});

const getFingerprint = async (withExtra: boolean) => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestTemplateSettingsField);
            c.register(TestLinkNodeType);
            c.register(TestListNodeType);
            if (withExtra) {
                c.register(TestExtraNodeType);
            }
        }
    }).handle();
    return container.resolve(BuildFingerprint) as BuildFingerprint.Interface;
};

describe("BuildFingerprint", () => {
    it("gives equal fingerprints and an empty diff for the same registrations", async () => {
        const fingerprint = await getFingerprint(true);
        const menu = menuOf([link("link-1", "article")]);
        const a = await fingerprint.compute(menu);
        const b = await fingerprint.compute(menu);
        expect(a).toEqual(b);
        expect(fingerprint.diff(a, b)).toEqual([]);
        expect(a.contributions).toEqual({ "testLink:models": "article" });
        expect(Object.keys(a.nodeTypes)).toContain("testLink");
        expect(a.nodeTypes.testLink).toMatch(/^[0-9a-f]{16}$/);
    });

    it("lists an added node type", async () => {
        const menu = menuOf([link("link-1", "article")]);
        const without = await (await getFingerprint(false)).compute(menu);
        const withExtra = await getFingerprint(true);
        const current = await withExtra.compute(menu);
        expect(withExtra.diff(without, current)).toEqual([
            { part: "nodeTypes", names: ["testExtra"] }
        ]);
        expect(withExtra.diff(current, without)).toEqual([
            { part: "nodeTypes", names: ["testExtra"] }
        ]);
    });

    it("lists a changed contribution", async () => {
        const fingerprint = await getFingerprint(true);
        const stored = await fingerprint.compute(menuOf([link("link-1", "article")]));
        const current = await fingerprint.compute(menuOf([link("link-1", "page")]));
        expect(fingerprint.diff(stored, current)).toEqual([
            { part: "contributions", names: ["testLink:models"] }
        ]);
    });

    it("lists changed node fields and settings", async () => {
        const fingerprint = await getFingerprint(true);
        const current = await fingerprint.compute(menuOf([]));
        expect(
            fingerprint.diff({ ...current, nodeFields: "x", settings: "y" }, current)
        ).toEqual([
            { part: "nodeFields", names: [] },
            { part: "settings", names: [] }
        ]);
    });
});
