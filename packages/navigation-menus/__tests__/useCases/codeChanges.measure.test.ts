import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { CreateMenuRepository } from "~/api/features/CreateMenu/abstractions/index.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { GetCodeChangesUseCase } from "~/api/features/GetCodeChanges/abstractions.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { MAX_CODE_CHANGE_SCAN } from "~/api/domain/constants.js";
import type { ResolvedNavigationNode } from "~/api/domain/resolvedMenu.js";

const MENUS = MAX_CODE_CHANGE_SCAN;
const TOP_NODES = 20;
const CHILD_NODES = 9;
const BATCH = 50;
const TIMEOUT_MS = 600_000;

interface SeedContext {
    container: Container;
}

const nodeId = (index: number): string => `node-${String(index).padStart(4, "0")}`;

/** 20 top nodes with 9 children each: 200 nodes. */
const menuTree = (): NavigationMenuNode[] => {
    let index = 0;
    const node = (children: NavigationMenuNode[]): NavigationMenuNode => {
        const id = nodeId(index++);
        return {
            id,
            type: "testLink",
            title: `Title ${id}`,
            data: { url: `/${id}`, ref: id, model: "model-a" },
            extensions: {},
            children
        };
    };
    const tree: NavigationMenuNode[] = [];
    for (let top = 0; top < TOP_NODES; top++) {
        const parent = node([]);
        for (let child = 0; child < CHILD_NODES; child++) {
            parent.children.push(node([]));
        }
        tree.push(parent);
    }
    return tree;
};

const resolvedTree = (tree: NavigationMenuNode[]): ResolvedNavigationNode[] =>
    tree.map(node => ({
        id: node.id,
        type: node.type,
        title: node.title ?? "",
        url: `/${node.id}`,
        path: null,
        generated: false,
        extensions: {},
        children: resolvedTree(node.children)
    }));

const inBatches = async <T>(items: T[], run: (item: T) => Promise<void>): Promise<void> => {
    for (let start = 0; start < items.length; start += BATCH) {
        // oxlint-disable-next-line no-await-in-loop -- seeding in batches of 50.
        await Promise.all(items.slice(start, start + BATCH).map(run));
    }
};

const seed = async (): Promise<SeedContext> => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
        }
    }).handle();
    const createMenu = container.resolve(CreateMenuRepository);
    const builds = container.resolve(MenuBuildRepository);
    const builtAt = new Date().toISOString();

    const specs: number[] = [];
    for (let index = 0; index < MENUS; index++) {
        specs.push(index);
    }
    await inBatches(specs, async index => {
        const tree = menuTree();
        const created = await createMenu.execute({
            title: `Menu ${String(index).padStart(4, "0")}`,
            nodes: FlatNodes.flatten(tree)
        });
        if (created.isFail()) {
            throw new Error(created.error.message);
        }
        const menu = created.value!;
        await publishLatest(container, menu.menuId);
        const nodes = resolvedTree(tree);
        const resolvedNodes = FlatNodes.flatten<ResolvedNavigationNode>(nodes);
        const saved = await builds.save({
            slug: `menu-${String(index).padStart(4, "0")}`,
            menuId: menu.menuId,
            groupId: menu.menuId,
            fingerprint: {
                nodeTypes: { testLink: "hash" },
                nodeFields: "fields",
                settings: "settings",
                contributions: { "testLink:models": "old" }
            },
            resolvedNodes,
            nodeIssues: {},
            generatedWatchIds: [],
            targetTitles: "{}",
            builtAt
        });
        expect(saved.isOk()).toBe(true);
    });

    return { container };
};

describe.skipIf(!process.env.NAV_MENUS_MEASURE)("GetCodeChangesUseCase measurement", () => {
    let ctx: SeedContext;

    // The DynamoDB tables are created before each test, so the seed runs in `beforeEach`;
    // the file has one test.
    beforeEach(async () => {
        ctx = await seed();
    }, TIMEOUT_MS);

    it(
        "scans 500 builds with 200 nodes each",
        async () => {
            const useCase = ctx.container.resolve(GetCodeChangesUseCase);
            const heapBefore = process.memoryUsage().heapUsed;
            let heapPeak = heapBefore;
            const sampler = setInterval(() => {
                heapPeak = Math.max(heapPeak, process.memoryUsage().heapUsed);
            }, 5);
            const started = performance.now();
            const result = await useCase.execute();
            const elapsedMs = performance.now() - started;
            clearInterval(sampler);
            const heapAfter = process.memoryUsage().heapUsed;
            heapPeak = Math.max(heapPeak, heapAfter);

            expect(result.isOk()).toBe(true);
            expect(result.value!.builtMenus).toBe(MENUS);
            expect(result.value!.outdatedMenus).toBe(MENUS);
            expect(result.value!.truncated).toBe(false);

            const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
            // Written to stdout directly: the test runner does not show `console.log` here.
            process.stdout.write(
                `\ngetCodeChanges: ${result.value!.builtMenus} builds in ${elapsedMs.toFixed(0)} ms, ` +
                    `heap growth ${mb(heapAfter - heapBefore)} MB (peak +${mb(heapPeak - heapBefore)} MB)\n`
            );
        },
        TIMEOUT_MS
    );
});
