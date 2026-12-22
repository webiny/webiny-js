import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { REBUILD_ALL_GROUP_KEY } from "~/api/domain/constants.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    return {
        builds: container.resolve(MenuBuildRepository),
        requests: container.resolve(GroupRequestRepository),
        owners: container.resolve(GroupOwnerRepository),
        syncStates: container.resolve(SyncStateRepository)
    };
};

const createBuild = (
    slug: string,
    language?: string,
    groupId = "group-aaaa"
): NavigationMenuBuild => ({
    menuId: `menu-${slug}-${language ?? "none"}`,
    groupId,
    slug,
    language,
    fingerprint: {
        nodeTypes: { group: "1" },
        nodeFields: "abc",
        settings: "def",
        contributions: { "group:resolve": "x" }
    },
    resolvedTree: [
        {
            id: "node-aaaaaa",
            type: "group",
            title: "Group",
            url: null,
            path: null,
            generated: false,
            extensions: { a: 1 },
            children: [
                {
                    id: "node-bbbbbb",
                    type: "external",
                    title: "Child",
                    url: "https://example.com",
                    path: null,
                    openIn: "blank",
                    generated: false,
                    extensions: {},
                    children: []
                }
            ]
        }
    ],
    nodeIssues: {
        "node-bbbbbb": [{ code: "urlNotBuilt" }, { code: "generatedUrlNotBuilt", count: 2 }]
    },
    generatedWatchIds: ["testLink:one", "testLink:two"],
    builtAt: "2026-12-03T10:00:00.000Z"
});

describe("build records", () => {
    it("round-trips a build and keys it by slug and language", async () => {
        const { builds } = await setup();
        const plain = createBuild("main");
        const de = createBuild("main", "de");
        const other = createBuild("footer", undefined, "group-bbbb");

        for (const build of [plain, de, other]) {
            expect((await builds.save(build)).isOk()).toBe(true);
        }

        expect((await builds.get({ slug: "main" })).value).toEqual(plain);
        expect((await builds.get({ slug: "main", language: "de" })).value).toEqual(de);
        expect((await builds.get({ slug: "nope" })).value).toBeNull();

        const many = await builds.getMany([
            { slug: "main" },
            { slug: "main", language: "de" },
            { slug: "missing" },
            { slug: "footer" }
        ]);
        expect(many.value!.map(b => b.menuId).sort()).toEqual(
            [plain.menuId, de.menuId, other.menuId].sort()
        );

        const byGroup = await builds.listByGroup("group-aaaa");
        expect(byGroup.value!.map(b => b.menuId).sort()).toEqual([plain.menuId, de.menuId].sort());
        const bySlug = await builds.listBySlug("footer");
        expect(bySlug.value).toEqual([other]);
        const page = await builds.listPage(undefined, 10);
        expect(page.value!.items).toHaveLength(3);
    });

    it("replaces a build on save and deletes only the named ones", async () => {
        const { builds } = await setup();
        const plain = createBuild("main");
        const de = createBuild("main", "de");
        await builds.save(plain);
        await builds.save(de);

        const changed = { ...plain, builtAt: "2026-12-04T10:00:00.000Z" };
        await builds.save(changed);
        expect((await builds.get({ slug: "main" })).value).toEqual(changed);

        await builds.deleteMany([{ slug: "main" }]);
        expect((await builds.get({ slug: "main" })).value).toBeNull();
        expect((await builds.get({ slug: "main", language: "de" })).value).toEqual(de);
    });

    it("updates group requests, merging maps and creating when missing", async () => {
        const { requests } = await setup();
        expect((await requests.get("group-aaaa")).value).toBeNull();

        const created = await requests.update("group-aaaa", {
            requestId: "req-1",
            deletedMenuIds: { m1: "2026-12-03T10:00:00.000Z" }
        });
        expect(created.value).toEqual({
            groupKey: "group-aaaa",
            requestId: "req-1",
            deletedMenuIds: { m1: "2026-12-03T10:00:00.000Z" },
            touchedMenuIds: {},
            syncRequestedAt: {},
            syncSuggestedAt: {}
        });

        // Touched menus older than an hour are pruned: use a recent time.
        const touchedAt = new Date().toISOString();
        await requests.update("group-aaaa", {
            deletedMenuIds: { m2: "2026-12-03T11:00:00.000Z" },
            touchedMenuIds: { m3: touchedAt }
        });
        expect((await requests.get("group-aaaa")).value).toEqual({
            groupKey: "group-aaaa",
            requestId: "req-1",
            deletedMenuIds: {
                m1: "2026-12-03T10:00:00.000Z",
                m2: "2026-12-03T11:00:00.000Z"
            },
            touchedMenuIds: { m3: touchedAt },
            syncRequestedAt: {},
            syncSuggestedAt: {}
        });
    });

    it("updates group owners: create, merge, clear, null removal and token guard", async () => {
        const { owners } = await setup();

        const created = await owners.update(REBUILD_ALL_GROUP_KEY, {
            ownerToken: "token-1",
            buildTaskId: "task-1",
            heartbeatAt: "2026-12-03T10:00:00.000Z",
            everBuilt: true,
            slugConflict: true,
            handledRequestId: "req-1",
            deletionsHandledAt: { m1: "2026-12-03T10:00:00.000Z" },
            buildErrors: {
                m1: { message: "boom", at: "2026-12-03T10:00:00.000Z" },
                m2: { message: "bang", at: "2026-12-03T10:01:00.000Z" }
            }
        });
        expect(created.value).toEqual({
            groupKey: REBUILD_ALL_GROUP_KEY,
            ownerToken: "token-1",
            buildTaskId: "task-1",
            heartbeatAt: "2026-12-03T10:00:00.000Z",
            everBuilt: true,
            slugConflict: true,
            handledRequestId: "req-1",
            deletionsHandledAt: { m1: "2026-12-03T10:00:00.000Z" },
            buildErrors: {
                m1: { message: "boom", at: "2026-12-03T10:00:00.000Z" },
                m2: { message: "bang", at: "2026-12-03T10:01:00.000Z" }
            },
            syncHandledAt: {},
            syncErrors: {}
        });

        await owners.update(REBUILD_ALL_GROUP_KEY, { buildErrors: { m1: null } });
        const afterRemoval = (await owners.get(REBUILD_ALL_GROUP_KEY)).value!;
        expect(afterRemoval.buildErrors).toEqual({
            m2: { message: "bang", at: "2026-12-03T10:01:00.000Z" }
        });
        expect(afterRemoval.everBuilt).toBe(true);
        expect(afterRemoval.ownerToken).toBe("token-1");

        const wrong = await owners.update(
            REBUILD_ALL_GROUP_KEY,
            { slugConflict: false, ownerToken: null },
            "other-token"
        );
        expect(wrong.isOk()).toBe(true);
        expect(wrong.value).toBeNull();
        const untouched = (await owners.get(REBUILD_ALL_GROUP_KEY)).value!;
        expect(untouched.slugConflict).toBe(true);
        expect(untouched.ownerToken).toBe("token-1");

        const cleared = await owners.update(
            REBUILD_ALL_GROUP_KEY,
            { ownerToken: null, buildTaskId: null, heartbeatAt: null, handledRequestId: null },
            "token-1"
        );
        expect(cleared.value).toMatchObject({
            everBuilt: true,
            slugConflict: true,
            ownerToken: undefined,
            buildTaskId: undefined,
            heartbeatAt: undefined,
            handledRequestId: undefined
        });

        await owners.update("group-aaaa", { everBuilt: true });
        const many = await owners.getMany([REBUILD_ALL_GROUP_KEY, "group-aaaa", "group-zzzz"]);
        expect(many.value!.map(o => o.groupKey).sort()).toEqual(
            [REBUILD_ALL_GROUP_KEY, "group-aaaa"].sort()
        );
    });

    it("saves sync states, lists them by exact watch id and deletes by menu id", async () => {
        const { syncStates } = await setup();
        await syncStates.update("menu-aaaaaa", { systemWatchIds: ["wbPage:1", "wbPage:2"] });
        await syncStates.update("menu-bbbbbb", { systemWatchIds: ["wbPage:10"] });
        await syncStates.update("menu-cccccc", { systemWatchIds: [] });
        await syncStates.update("menu-aaaaaa", { systemWatchIds: ["wbPage:1", "wbPage:3"] });

        const found = await syncStates.listByWatchIds(["wbPage:1"]);
        expect(found.value).toEqual([
            { menuId: "menu-aaaaaa", systemWatchIds: ["wbPage:1", "wbPage:3"], systemWrites: {} }
        ]);
        expect((await syncStates.listByWatchIds([])).value).toEqual([]);

        const many = await syncStates.getMany(["menu-aaaaaa", "menu-bbbbbb", "menu-missing"]);
        expect(many.value!.map(s => s.menuId).sort()).toEqual(["menu-aaaaaa", "menu-bbbbbb"]);

        await syncStates.deleteMany(["menu-aaaaaa"]);
        const rest = await syncStates.getMany(["menu-aaaaaa", "menu-bbbbbb", "menu-cccccc"]);
        expect(rest.value!.map(s => s.menuId).sort()).toEqual(["menu-bbbbbb", "menu-cccccc"]);
    });
});
