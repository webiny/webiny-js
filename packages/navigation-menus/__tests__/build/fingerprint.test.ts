import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { z } from "zod";
import { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestModelTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestEntryTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestListNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestExtraNodeType } from "~tests/helpers/buildNodeTypes.js";
import { BuildFingerprint } from "~/api/features/BuildFingerprint/abstractions.js";
import { NavigationMenuNodeExtension } from "~/exports/api/navigation-menus.js";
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

const extra = (id: string): NavigationMenuNode => ({
    id,
    type: "testExtra",
    title: id,
    data: {},
    extensions: {},
    children: []
});

class IconFieldImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("icon", f => f.type("text").label("Icon"));
    }
}
const IconField = NavigationMenuNodeExtension.createImplementation({
    implementation: IconFieldImpl,
    dependencies: []
});

class WeightFieldImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("weight", f => f.type("number").label("Weight"));
    }
}
const WeightField = NavigationMenuNodeExtension.createImplementation({
    implementation: WeightFieldImpl,
    dependencies: []
});

interface FingerprintOptions {
    withExtra: boolean;
    /** Registers the extra settings fields and node fields in the opposite order. */
    reversed?: boolean;
}

const getFingerprint = async (options: FingerprintOptions) => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestTemplateSettingsField);
            c.register(TestLinkNodeType);
            c.register(TestListNodeType);
            if (options.withExtra) {
                c.register(TestExtraNodeType);
            }
            if (options.reversed) {
                c.register(TestEntryTemplateSettingsField);
                c.register(TestModelTemplateSettingsField);
                c.register(WeightField);
                c.register(IconField);
            } else {
                c.register(TestModelTemplateSettingsField);
                c.register(TestEntryTemplateSettingsField);
                c.register(IconField);
                c.register(WeightField);
            }
        }
    }).handle();
    return container.resolve(BuildFingerprint);
};

describe("BuildFingerprint", () => {
    it("gives equal fingerprints and an empty diff for the same registrations", async () => {
        const fingerprint = await getFingerprint({ withExtra: true });
        const menu = menuOf([link("link-1", "article")]);
        const a = await fingerprint.compute(menu);
        const b = await fingerprint.compute(menu);
        expect(a).toEqual(b);
        expect(fingerprint.diffStored(a, b, menu)).toEqual([]);
        expect(a.contributions).toEqual({ "testLink:models": "article" });
        expect(Object.keys(a.nodeTypes)).toContain("testLink");
        expect(a.nodeTypes.testLink).toMatch(/^[0-9a-f]{16}$/);
        const removed = { ...link("link-2", "page"), excludedFromSync: true };
        const withRemoved = await fingerprint.compute(menuOf([...menu.tree, removed]));
        expect(withRemoved.contributions).toEqual(a.contributions);
    });

    it("lists an added node type that the menu uses, and a used type that was removed", async () => {
        const menu = menuOf([link("link-1", "article"), extra("extra-1")]);
        const without = await (await getFingerprint({ withExtra: false })).compute(menu);
        const withExtra = await getFingerprint({ withExtra: true });
        const current = await withExtra.compute(menu);
        expect(Object.keys(without.nodeTypes)).toEqual(["testLink"]);
        expect(withExtra.diffStored(without, current, menu)).toEqual([
            { part: "nodeTypes", names: ["testExtra"] }
        ]);
        expect(withExtra.diffStored(current, without, menu)).toEqual([
            { part: "nodeTypes", names: ["testExtra"] }
        ]);
    });

    it("does not list an added node type that the menu does not use", async () => {
        const menu = menuOf([link("link-1", "article")]);
        const without = await (await getFingerprint({ withExtra: false })).compute(menu);
        const withExtra = await getFingerprint({ withExtra: true });
        const current = await withExtra.compute(menu);
        expect(Object.keys(current.nodeTypes)).toEqual(["testLink"]);
        expect(withExtra.diffStored(without, current, menu)).toEqual([]);
    });

    it("gives equal node field and settings parts whatever the registration order", async () => {
        const menu = menuOf([link("link-1", "article")]);
        const a = await (await getFingerprint({ withExtra: true })).compute(menu);
        const b = await (await getFingerprint({ withExtra: true, reversed: true })).compute(menu);
        expect(b.nodeFields).toBe(a.nodeFields);
        expect(b.settings).toBe(a.settings);
    });

    it("lists a changed contribution", async () => {
        const fingerprint = await getFingerprint({ withExtra: true });
        const stored = await fingerprint.compute(menuOf([link("link-1", "article")]));
        const current = await fingerprint.compute(menuOf([link("link-1", "page")]));
        expect(fingerprint.diffStored(stored, current, menuOf([link("link-1", "page")]))).toEqual([
            { part: "contributions", names: ["testLink:models"] }
        ]);
    });

    it("lists changed node fields and settings", async () => {
        const fingerprint = await getFingerprint({ withExtra: true });
        const current = await fingerprint.compute(menuOf([]));
        expect(fingerprint.diffStored(
            { ...current, nodeFields: "x", settings: "y" },
            current,
            menuOf([])
        )).toEqual([
            { part: "nodeFields", names: [] },
            { part: "settings", names: [] }
        ]);
    });
});

/** Contribution version per model; a changed version stands for a changed CMS model. */
const modelVersions: Record<string, string> = {};

/** Node ids of every `fingerprint` call of the `testList` type below. */
const modelListCalls: string[][] = [];

/** `testList` whose contributions are keyed per model: `{ [data.model]: version }`. */
class ModelListType implements NavigationNodeType.Interface {
    public readonly type = "testList";
    public readonly label = "Test list";
    public readonly languageAware = false;
    public readonly expands = true;
    public readonly dataSchema = z.record(z.string(), z.unknown());

    public titleRequired() {
        return true;
    }

    public allowsChildren() {
        return false;
    }

    public watchIds() {
        return [];
    }

    public async resolve(nodes: NavigationMenuNode[]) {
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }

    public async expand(nodes: NavigationMenuNode[]) {
        return nodes.map(node => ({ nodeId: node.id, nodes: [] }));
    }

    public async fingerprint(nodes: NavigationMenuNode[]) {
        modelListCalls.push(nodes.map(node => node.id));
        const parts: Record<string, string> = {};
        for (const node of nodes) {
            const model = String(node.data.model);
            parts[model] = modelVersions[model] ?? "v1";
        }
        return parts;
    }
}

const ModelListNodeType = NavigationNodeType.createImplementation({
    implementation: ModelListType,
    dependencies: []
});

const list = (id: string, model: string): NavigationMenuNode => ({
    id,
    type: "testList",
    title: id,
    data: { model },
    extensions: {},
    children: []
});

interface CurrentFingerprintOptions {
    withLink: boolean;
    withExtra: boolean;
    withIcon?: boolean;
}

const getCurrentFingerprint = async (options: CurrentFingerprintOptions) => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestTemplateSettingsField);
            c.register(ModelListNodeType);
            if (options.withLink) {
                c.register(TestLinkNodeType);
            }
            if (options.withExtra) {
                c.register(TestExtraNodeType);
            }
            if (options.withIcon) {
                c.register(IconField);
            }
        }
    }).handle();
    return container.resolve(BuildFingerprint);
};

describe("BuildFingerprint across menus", () => {
    const m1 = { ...menuOf([list("list-1", "article")]), id: "m1#0001", menuId: "m1" };
    const m2 = {
        ...menuOf([list("list-2", "article"), list("list-3", "author")]),
        id: "m2#0001",
        menuId: "m2"
    };

    beforeEach(() => {
        modelListCalls.length = 0;
        for (const key of Object.keys(modelVersions)) {
            delete modelVersions[key];
        }
    });

    it("calls each type's fingerprint once with the nodes of every menu", async () => {
        const fingerprint = await getCurrentFingerprint({ withLink: true, withExtra: true });
        const current = await fingerprint.computeCurrent([m1, m2]);
        expect(modelListCalls).toEqual([["list-1", "list-2", "list-3"]]);
        expect(current.contributions).toEqual({
            "testList:article": "v1",
            "testList:author": "v1"
        });
        // Every registered type, the built-in ones included.
        expect(Object.keys(current.nodeTypes)).toEqual(
            expect.arrayContaining(["testExtra", "testLink", "testList"])
        );
    });

    it("gives an empty diff when another menu uses more models and types are registered", async () => {
        const fingerprint = await getCurrentFingerprint({ withLink: true, withExtra: true });
        const stored = await fingerprint.compute(m1);
        const current = await fingerprint.computeCurrent([m1, m2]);
        expect(fingerprint.diffStored(stored, current, m1)).toEqual([]);
    });

    it("lists a changed contribution of the menu's model", async () => {
        const fingerprint = await getCurrentFingerprint({ withLink: true, withExtra: true });
        const stored = await fingerprint.compute(m1);
        modelVersions.article = "v2";
        const current = await fingerprint.computeCurrent([m1, m2]);
        expect(fingerprint.diffStored(stored, current, m1)).toEqual([
            { part: "contributions", names: ["testList:article"] }
        ]);
    });

    it("does not list a changed contribution of a model the menu does not use", async () => {
        const fingerprint = await getCurrentFingerprint({ withLink: true, withExtra: true });
        const stored = await fingerprint.compute(m1);
        modelVersions.author = "v2";
        const current = await fingerprint.computeCurrent([m1, m2]);
        expect(fingerprint.diffStored(stored, current, m1)).toEqual([]);
    });

    it("lists a stored contribution missing from the current fingerprint", async () => {
        const fingerprint = await getCurrentFingerprint({ withLink: true, withExtra: true });
        const stored = await fingerprint.compute(m1);
        const current = await fingerprint.computeCurrent([m2]);
        const withGone = {
            ...stored,
            contributions: { ...stored.contributions, "testList:gone": "v1" }
        };
        expect(fingerprint.diffStored(withGone, current, m1)).toEqual([
            { part: "contributions", names: ["testList:gone"] }
        ]);
    });

    it("lists a node type unregistered after the build", async () => {
        const menu = { ...m1, tree: [list("list-1", "article"), link("link-1", "article")] };
        const stored = await (
            await getCurrentFingerprint({ withLink: true, withExtra: true })
        ).compute(menu);
        const fingerprint = await getCurrentFingerprint({ withLink: false, withExtra: true });
        const current = await fingerprint.computeCurrent([menu, m2]);
        expect(fingerprint.diffStored(stored, current, menu)).toEqual([
            { part: "nodeTypes", names: ["testLink"] },
            { part: "contributions", names: ["testLink:models"] }
        ]);
    });

    it("lists a used type that was missing at build time and is registered again", async () => {
        const menu = { ...m1, tree: [list("list-1", "article"), extra("extra-1")] };
        const stored = await (
            await getCurrentFingerprint({ withLink: true, withExtra: false })
        ).compute(menu);
        expect(Object.keys(stored.nodeTypes)).toEqual(["testList"]);
        const fingerprint = await getCurrentFingerprint({ withLink: true, withExtra: true });
        const current = await fingerprint.computeCurrent([menu, m2]);
        expect(fingerprint.diffStored(stored, current, menu)).toEqual([
            { part: "nodeTypes", names: ["testExtra"] }
        ]);
    });

    it("lists changed node fields and settings", async () => {
        const stored = await (
            await getCurrentFingerprint({ withLink: true, withExtra: true })
        ).compute(m1);
        const fingerprint = await getCurrentFingerprint({
            withLink: true,
            withExtra: true,
            withIcon: true
        });
        const current = await fingerprint.computeCurrent([m1, m2]);
        expect(fingerprint.diffStored({ ...stored, settings: "y" }, current, m1)).toEqual([
            { part: "nodeFields", names: [] },
            { part: "settings", names: [] }
        ]);
    });
});
