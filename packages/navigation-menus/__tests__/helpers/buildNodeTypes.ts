import { z } from "zod";
import { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationGeneratedNode } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeExpansion } from "~/api/contracts/index.js";
import type { NavigationNodeQueryError } from "~/api/contracts/index.js";
import type { NavigationNodeTypeContext } from "~/api/contracts/index.js";
import type { NavigationOverridableSetting } from "~/api/contracts/index.js";

export interface BuildNodeTypeCalls {
    resolve: Record<string, string[][]>;
    expand: Record<string, string[][]>;
    fingerprint: Record<string, string[][]>;
    mapToLanguage: Record<string, string[][]>;
    /** The context of each `expand` call, at the same index as its node ids in `expand`. */
    expandContexts: Record<string, NavigationNodeTypeContext[]>;
}

/** Node ids of every call, per type. Reset with `resetBuildNodeTypeCalls()`. */
export const buildNodeTypeCalls: BuildNodeTypeCalls = {
    resolve: {},
    expand: {},
    fingerprint: {},
    mapToLanguage: {},
    expandContexts: {}
};

export interface BuildFingerprintFailure {
    enabled: boolean;
}

/** While enabled, the `testLink` fingerprint throws, as a node type does on a failed read. */
export const buildFingerprintFailure: BuildFingerprintFailure = { enabled: false };

/** Page id → language → page id; read by the `testPage` language mapping. Reset with `resetBuildNodeTypeCalls()`. */
export const testPageTranslations: Record<string, Record<string, string>> = {};

/** Page id → its title, given by the `testPage` resolve and language mapping. Reset with `resetBuildNodeTypeCalls()`. */
export const testPageTitles: Record<string, string> = {};

/** Page ids the `testPage` resolve reports as not live. Reset with `resetBuildNodeTypeCalls()`. */
export const testDeadPageIds = new Set<string>();

export interface BuildMapToLanguageFailure {
    enabled: boolean;
}

/** While enabled, the `testPage` language mapping throws. */
export const buildMapToLanguageFailure: BuildMapToLanguageFailure = { enabled: false };

export const resetBuildNodeTypeCalls = (): void => {
    buildFingerprintFailure.enabled = false;
    buildMapToLanguageFailure.enabled = false;
    testDeadPageIds.clear();
    for (const key of Object.keys(testPageTranslations)) {
        delete testPageTranslations[key];
    }
    for (const key of Object.keys(testPageTitles)) {
        delete testPageTitles[key];
    }
    buildNodeTypeCalls.mapToLanguage = {};
    buildNodeTypeCalls.resolve = {};
    buildNodeTypeCalls.expand = {};
    buildNodeTypeCalls.fingerprint = {};
    buildNodeTypeCalls.expandContexts = {};
};

const record = (
    calls: Record<string, string[][]>,
    type: string,
    nodes: NavigationMenuNode[]
): void => {
    calls[type] = [...(calls[type] ?? []), nodes.map(node => node.id)];
};

/**
 * Resolves from `data.url`, `data.live` (default true) and `data.title`. A node-level
 * `prefix` override (setting `test.template`) is put in front of the URL.
 */
class TestLinkNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testLink";
    public readonly label = "Test link";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = z.record(z.string(), z.unknown());
    public readonly overridableSettings: NavigationOverridableSetting[] = [
        { overrideKey: "prefix", settingKey: "test.template" }
    ];

    public titleRequired() {
        return false;
    }

    public allowsChildren() {
        return true;
    }

    public watchIds(node: NavigationMenuNode) {
        return [`testLink:${String(node.data.ref)}`];
    }

    public async resolve(nodes: NavigationMenuNode[], context: NavigationNodeTypeContext) {
        record(buildNodeTypeCalls.resolve, this.type, nodes);
        return nodes.map(node => {
            const url = node.data.url as string | undefined;
            const prefix = context.settings(node.id).value("test.template");
            return {
                nodeId: node.id,
                live: node.data.live !== false,
                title: node.data.title as string | undefined,
                url: typeof prefix === "string" && url !== undefined ? `${prefix}${url}` : url
            };
        });
    }

    public async fingerprint(nodes: NavigationMenuNode[]) {
        record(buildNodeTypeCalls.fingerprint, this.type, nodes);
        if (buildFingerprintFailure.enabled) {
            throw new Error("Models read failed.");
        }
        return { models: (nodes[0]?.data.model as string | undefined) ?? "none" };
    }
}

export const TestLinkNodeType = NavigationNodeType.createImplementation({
    implementation: TestLinkNodeTypeImpl,
    dependencies: []
});

export interface TestListItem {
    key: string;
    title: string;
    url?: string;
    watchIds: string[];
}

/** Expands `data.items`; returns `data.error` as a query error; throws when a node has `data.fail`. */
class TestListNodeTypeImpl implements NavigationNodeType.Interface {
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
        record(buildNodeTypeCalls.resolve, this.type, nodes);
        return nodes.map(node => ({ nodeId: node.id, live: node.data.live !== false }));
    }

    public async expand(
        nodes: NavigationMenuNode[],
        context: NavigationNodeTypeContext
    ): Promise<NavigationNodeExpansion[]> {
        record(buildNodeTypeCalls.expand, this.type, nodes);
        buildNodeTypeCalls.expandContexts[this.type] = [
            ...(buildNodeTypeCalls.expandContexts[this.type] ?? []),
            context
        ];
        if (nodes.some(node => node.data.fail === true)) {
            throw new Error("List read failed.");
        }
        return nodes.map(node => {
            const error = node.data.error as NavigationNodeQueryError | undefined;
            if (error) {
                return { nodeId: node.id, nodes: [], error };
            }
            const listedItems = node.data.items as TestListItem[] | undefined;
            const items = listedItems ?? [];
            const generated: NavigationGeneratedNode[] = items.map(item => ({
                key: item.key,
                type: "testLink",
                title: item.title,
                url: item.url,
                watchIds: item.watchIds
            }));
            const totalCount = node.data.totalCount;
            if (typeof totalCount === "number") {
                return { nodeId: node.id, nodes: generated, totalCount };
            }
            return { nodeId: node.id, nodes: generated };
        });
    }
}

export const TestListNodeType = NavigationNodeType.createImplementation({
    implementation: TestListNodeTypeImpl,
    dependencies: []
});

/** Required members only. */
class TestExtraNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testExtra";
    public readonly label = "Test extra";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = z.record(z.string(), z.unknown());

    public titleRequired() {
        return false;
    }

    public allowsChildren() {
        return false;
    }

    public watchIds() {
        return [];
    }

    public async resolve(nodes: NavigationMenuNode[]) {
        record(buildNodeTypeCalls.resolve, this.type, nodes);
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }
}

export const TestExtraNodeType = NavigationNodeType.createImplementation({
    implementation: TestExtraNodeTypeImpl,
    dependencies: []
});

/** Language aware; maps `data.pageId` through `testPageTranslations`. */
class TestPageNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testPage";
    public readonly label = "Test page";
    public readonly languageAware = true;
    public readonly expands = false;
    public readonly dataSchema = z.record(z.string(), z.unknown());

    public titleRequired() {
        return false;
    }

    public allowsChildren() {
        return true;
    }

    public watchIds(node: NavigationMenuNode) {
        return [`testPage:${String(node.data.pageId)}`];
    }

    public async resolve(nodes: NavigationMenuNode[]) {
        record(buildNodeTypeCalls.resolve, this.type, nodes);
        return nodes.map(node => ({
            nodeId: node.id,
            live: !testDeadPageIds.has(String(node.data.pageId)),
            title: testPageTitles[String(node.data.pageId)]
        }));
    }

    public async mapToLanguage(nodes: NavigationMenuNode[], language: string) {
        record(buildNodeTypeCalls.mapToLanguage, this.type, nodes);
        if (buildMapToLanguageFailure.enabled) {
            throw new Error("Page translations read failed.");
        }
        return nodes.flatMap(node => {
            const pageId = testPageTranslations[String(node.data.pageId)]?.[language];
            if (pageId === undefined) {
                return [];
            }
            return [{ nodeId: node.id, data: { pageId }, title: testPageTitles[pageId] }];
        });
    }
}

export const TestPageNodeType = NavigationNodeType.createImplementation({
    implementation: TestPageNodeTypeImpl,
    dependencies: []
});

/** Data must be `{ url: string }`. */
class TestStrictNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testStrict";
    public readonly label = "Test strict";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = z.object({ url: z.string() });

    public titleRequired() {
        return false;
    }

    public allowsChildren() {
        return false;
    }

    public watchIds() {
        return [];
    }

    public async resolve(nodes: NavigationMenuNode[]) {
        record(buildNodeTypeCalls.resolve, this.type, nodes);
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }
}

export const TestStrictNodeType = NavigationNodeType.createImplementation({
    implementation: TestStrictNodeTypeImpl,
    dependencies: []
});
