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
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { ListMenuSummariesUseCase } from "~/api/features/ListMenuSummaries/abstractions.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { ResolvedNavigationNode } from "~/api/domain/resolvedMenu.js";

const GROUPS = 250;
const LANGUAGES = ["en", "de", "fr", "it"];
const TOP_NODES = 20;
const CHILD_NODES = 9;
const BATCH = 50;
const TIMEOUT_MS = 600_000;

interface SeededGroup {
    root: NavigationMenu;
    copies: NavigationMenu[];
}

interface SeedContext {
    container: Container;
    groups: SeededGroup[];
}

const nodeId = (index: number): string => `node-${String(index).padStart(4, "0")}`;

/** 20 top nodes with 9 children each: 200 nodes. Copies flag every tenth node. */
const menuTree = (copy: boolean): NavigationMenuNode[] => {
    let index = 0;
    const node = (children: NavigationMenuNode[]): NavigationMenuNode => {
        const id = nodeId(index++);
        return {
            id,
            type: "testLink",
            title: `Title ${id}`,
            data: { url: `/${id}`, ref: id },
            extensions: {},
            children,
            ...(copy ? { needsTranslation: index % 10 === 0, missingTranslation: false } : {})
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

    const menuSpecs: number[] = [];
    for (let index = 0; index < GROUPS * LANGUAGES.length; index++) {
        menuSpecs.push(index);
    }
    const menus: NavigationMenu[] = new Array(menuSpecs.length);
    await inBatches(menuSpecs, async index => {
        const group = Math.floor(index / LANGUAGES.length);
        const language = LANGUAGES[index % LANGUAGES.length];
        const tree = menuTree(language !== LANGUAGES[0]);
        const created = await createMenu.execute({
            title: `Menu ${String(group).padStart(4, "0")} ${language}`,
            language,
            nodes: FlatNodes.flatten(tree)
        });
        if (created.isFail()) {
            throw new Error(created.error.message);
        }
        const menu = StoredMenuReader.toMenu(created.value!).value!;
        menus[index] = menu;
        await publishLatest(container, menu.menuId);
    });

    const groups: SeededGroup[] = [];
    for (let group = 0; group < GROUPS; group++) {
        const members = menus.slice(group * LANGUAGES.length, (group + 1) * LANGUAGES.length);
        groups.push({ root: members[0], copies: members.slice(1) });
    }

    const groupRepository = container.resolve(MenuGroupRepository);
    const records = container.resolve(MenuSettingsRecordRepository);
    const owners = container.resolve(GroupOwnerRepository);
    const syncStates = container.resolve(SyncStateRepository);
    const builds = container.resolve(MenuBuildRepository);
    const builtAt = new Date().toISOString();

    await inBatches(groups, async ({ root }) => {
        const groupId = root.menuId;
        const created = await groupRepository.create({
            groupId,
            rootMenuId: root.menuId,
            slug: `menu-${groupId.toLowerCase().replace(/[^a-z0-9]/g, "")}`
        });
        expect(created.isOk()).toBe(true);
        const owner = await owners.update(groupId, { everBuilt: true });
        expect(owner.isOk()).toBe(true);
    });

    const slugs = new Map<string, string>();
    const groupResult = await groupRepository.getMany(groups.map(group => group.root.menuId));
    for (const group of groupResult.value!) {
        slugs.set(group.groupId, group.slug);
    }

    const allMenus = groups.flatMap(group => [
        { menu: group.root, groupId: group.root.menuId, copy: false },
        ...group.copies.map(menu => ({ menu, groupId: group.root.menuId, copy: true }))
    ]);
    await inBatches(allMenus, async ({ menu, groupId, copy }) => {
        const record = await records.create({
            menuId: menu.menuId,
            groupId,
            source: copy ? groupId : undefined,
            syncMode: copy ? "draft" : undefined
        });
        expect(record.isOk()).toBe(true);
        if (copy) {
            const state = await syncStates.update(menu.menuId, {
                systemSavedOn: menu.savedOn
            });
            expect(state.isOk()).toBe(true);
        }
        const nodes = resolvedTree(menu.tree);
        const resolvedNodes = FlatNodes.flatten<ResolvedNavigationNode>(nodes);
        const saved = await builds.save({
            slug: slugs.get(groupId)!,
            language: menu.language,
            menuId: menu.menuId,
            groupId,
            fingerprint: {
                nodeTypes: { testLink: "hash" },
                nodeFields: "fields",
                settings: "settings",
                contributions: {}
            },
            resolvedNodes,
            nodeIssues: { [nodeId(0)]: [{ code: "urlNotBuilt" }] },
            generatedWatchIds: [],
            targetTitles: "{}",
            builtAt
        });
        expect(saved.isOk()).toBe(true);
    });

    return { container, groups };
};

describe.skipIf(!process.env.NAV_MENUS_MEASURE)("ListMenuSummariesUseCase measurement", () => {
    let ctx: SeedContext;

    // The DynamoDB tables are created before each test (`db-dynamodb/src/testing/setupDynalite.ts`),
    // so the seed runs in `beforeEach`; the file has one test.
    beforeEach(async () => {
        ctx = await seed();
    }, TIMEOUT_MS);

    it(
        "lists 1000 menus with 200 nodes each",
        async () => {
            const useCase = ctx.container.resolve(ListMenuSummariesUseCase);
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
            expect(result.value!.items).toHaveLength(GROUPS * LANGUAGES.length);
            expect(result.value!.truncated).toBe(false);

            const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
            // Written to stdout directly: the test runner does not show `console.log` here.
            process.stdout.write(
                `\nlistMenuSummaries: ${result.value!.items.length} menus in ${elapsedMs.toFixed(0)} ms, ` +
                    `heap growth ${mb(heapAfter - heapBefore)} MB (peak +${mb(heapPeak - heapBefore)} MB)\n`
            );
        },
        TIMEOUT_MS
    );
});
