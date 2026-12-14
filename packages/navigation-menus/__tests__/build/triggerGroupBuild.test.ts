import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NoopTaskService } from "~/testing/index.js";
import { FakeBuildTaskStatus } from "~/testing/index.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import type { NavigationMenuGroupRequestPatch } from "~/api/domain/NavigationMenuGroupRequest.js";
import { NAVIGATION_MENUS_BUILD_TASK } from "~/api/domain/constants.js";
import { NAVIGATION_MENUS_REBUILD_ALL_TASK } from "~/api/domain/constants.js";
import { REBUILD_ALL_GROUP_KEY } from "~/api/domain/constants.js";

interface DropHooks {
    /** How many next request updates lose their touched and deleted maps (a racing writer). */
    dropMaps: number;
    /** The next request update stores its sync entries with an earlier time (a racing writer). */
    restoreEarlier: boolean;
    updates: NavigationMenuGroupRequestPatch[];
}

const dropHooks: DropHooks = { dropMaps: 0, restoreEarlier: false, updates: [] };

class DroppingGroupRequestRepositoryImpl implements GroupRequestRepository.Interface {
    constructor(private readonly decoratee: GroupRequestRepository.Interface) {}

    get(groupKey: string) {
        return this.decoratee.get(groupKey);
    }

    update(groupKey: string, patch: NavigationMenuGroupRequestPatch) {
        dropHooks.updates.push(patch);
        if (dropHooks.dropMaps > 0) {
            dropHooks.dropMaps--;
            return this.decoratee.update(groupKey, { requestId: patch.requestId });
        }
        if (dropHooks.restoreEarlier) {
            dropHooks.restoreEarlier = false;
            const earlier = "2000-01-01T00:00:00.000Z";
            return this.decoratee.update(groupKey, {
                requestId: patch.requestId,
                syncRequestedAt: Object.fromEntries(
                    Object.keys(patch.syncRequestedAt ?? {}).map(id => [id, earlier])
                )
            });
        }
        return this.decoratee.update(groupKey, patch);
    }
}

const DroppingGroupRequestRepository = GroupRequestRepository.createDecorator({
    decorator: DroppingGroupRequestRepositoryImpl,
    dependencies: []
});

const setup = async () => {
    const { container } = await useHandler({
        register: (c: Container) => {
            c.registerDecorator(DroppingGroupRequestRepository);
        }
    }).handle();
    return {
        trigger: container.resolve(TriggerGroupBuild),
        requests: container.resolve(GroupRequestRepository),
        owners: container.resolve(GroupOwnerRepository),
        tasks: container.resolve(TaskService) as unknown as NoopTaskService,
        status: container.resolve(BuildTaskStatus) as unknown as FakeBuildTaskStatus
    };
};

const ownerOf = async (owners: GroupOwnerRepository.Interface, key: string) => {
    const result = await owners.get(key);
    return result.value!;
};

describe("TriggerGroupBuild", () => {
    beforeEach(() => {
        dropHooks.dropMaps = 0;
        dropHooks.restoreEarlier = false;
        dropHooks.updates = [];
    });

    it("starts one task and stores its id", async () => {
        const { trigger, tasks, owners, requests } = await setup();
        const result = await trigger.execute({ groupKeys: ["group-aaaa"] });
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(1);
        const owner = await ownerOf(owners, "group-aaaa");
        expect(tasks.triggered[0].definition).toBe(NAVIGATION_MENUS_BUILD_TASK);
        expect(tasks.triggered[0].input).toEqual({
            groupKey: "group-aaaa",
            ownerToken: owner.ownerToken
        });
        expect(owner.buildTaskId).toBe("task-1");
        expect(owner.heartbeatAt).toBeTruthy();
        const request = await requests.get("group-aaaa");
        expect(request.value!.requestId).toBeTruthy();
    });

    it("only changes the request while the task is active", async () => {
        const { trigger, tasks, owners, requests, status } = await setup();
        await trigger.execute({ groupKeys: ["group-aaaa"] });
        const first = (await requests.get("group-aaaa")).value!.requestId;
        status.active.set("task-1", true);
        await trigger.execute({ groupKeys: ["group-aaaa"] });
        expect(tasks.triggered).toHaveLength(1);
        expect((await requests.get("group-aaaa")).value!.requestId).not.toBe(first);
        expect((await ownerOf(owners, "group-aaaa")).buildTaskId).toBe("task-1");
    });

    it("starts a new task when the task is inactive", async () => {
        const { trigger, tasks, owners } = await setup();
        await trigger.execute({ groupKeys: ["group-aaaa"] });
        const firstToken = (await ownerOf(owners, "group-aaaa")).ownerToken;
        await trigger.execute({ groupKeys: ["group-aaaa"] });
        expect(tasks.triggered).toHaveLength(2);
        const owner = await ownerOf(owners, "group-aaaa");
        expect(owner.ownerToken).not.toBe(firstToken);
        expect(owner.buildTaskId).toBe("task-2");
    });

    it("takes over an owner with a stale heartbeat", async () => {
        const { trigger, tasks, owners, status } = await setup();
        await trigger.execute({ groupKeys: ["group-aaaa"] });
        status.active.set("task-1", true);
        const stale = new Date(Date.now() - 6 * 60 * 1000).toISOString();
        await owners.update("group-aaaa", { heartbeatAt: stale });
        await trigger.execute({ groupKeys: ["group-aaaa"] });
        expect(tasks.triggered).toHaveLength(2);
    });

    it("leaves no owner token when the trigger fails, and still starts the other key", async () => {
        const { trigger, tasks, owners } = await setup();
        tasks.nextFailure = new Error("no task");
        const result = await trigger.execute({ groupKeys: ["group-aaaa", "group-bbbb"] });
        expect(result.isFail()).toBe(true);
        expect(tasks.triggered).toHaveLength(1);
        const owned = await Promise.all(
            ["group-aaaa", "group-bbbb"].map(key => ownerOf(owners, key))
        );
        expect(owned.filter(owner => owner.ownerToken)).toHaveLength(1);
        expect(owned.filter(owner => !owner.ownerToken)).toHaveLength(1);
    });

    it("starts the rebuild-all task for all-menus", async () => {
        const { trigger, tasks } = await setup();
        await trigger.execute({ groupKeys: [REBUILD_ALL_GROUP_KEY] });
        expect(tasks.triggered[0].definition).toBe(NAVIGATION_MENUS_REBUILD_ALL_TASK);
    });

    it("starts two tasks for two group keys", async () => {
        const { trigger, tasks } = await setup();
        await trigger.execute({ groupKeys: ["group-aaaa", "group-bbbb"] });
        expect(tasks.triggered).toHaveLength(2);
    });

    it("merges touched and deleted menus into the request", async () => {
        const { trigger, requests } = await setup();
        await trigger.execute({
            groupKeys: ["group-aaaa"],
            touchedMenuIds: ["menu-aaaa"],
            deletedMenuIds: { "menu-bbbb": "2026-01-01T00:00:00.000Z" }
        });
        await trigger.execute({ groupKeys: ["group-aaaa"], touchedMenuIds: ["menu-cccc"] });
        const request = (await requests.get("group-aaaa")).value!;
        expect(Object.keys(request.touchedMenuIds).sort()).toEqual(["menu-aaaa", "menu-cccc"]);
        expect(request.deletedMenuIds).toEqual({ "menu-bbbb": "2026-01-01T00:00:00.000Z" });
    });
    it("starts one task for a group key given twice", async () => {
        const { trigger, tasks } = await setup();
        const result = await trigger.execute({ groupKeys: ["group-aaaa", "group-aaaa"] });
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(1);
        expect(dropHooks.updates).toHaveLength(1);
    });

    it("applies the touched and deleted menus again when a racing write dropped them", async () => {
        const { trigger, requests } = await setup();
        dropHooks.dropMaps = 1;
        const result = await trigger.execute({
            groupKeys: ["group-aaaa"],
            touchedMenuIds: ["menu-aaaa"],
            deletedMenuIds: { "menu-bbbb": "2026-01-01T00:00:00.000Z" }
        });
        expect(result.isOk()).toBe(true);
        expect(dropHooks.updates).toHaveLength(2);
        const request = (await requests.get("group-aaaa")).value!;
        expect(Object.keys(request.touchedMenuIds)).toEqual(["menu-aaaa"]);
        expect(request.deletedMenuIds).toEqual({ "menu-bbbb": "2026-01-01T00:00:00.000Z" });
    });

    it("fails after three attempts when the menus keep getting dropped", async () => {
        const { trigger } = await setup();
        dropHooks.dropMaps = 10;
        const result = await trigger.execute({
            groupKeys: ["group-aaaa"],
            touchedMenuIds: ["menu-aaaa"]
        });
        expect(result.isFail()).toBe(true);
        expect(dropHooks.updates).toHaveLength(3);
    });

    it("does not re-read the request when it names no menus", async () => {
        const { trigger } = await setup();
        dropHooks.dropMaps = 1;
        const result = await trigger.execute({ groupKeys: ["group-aaaa"] });
        expect(result.isOk()).toBe(true);
        expect(dropHooks.updates).toHaveLength(1);
    });

    it("prunes touched menus older than an hour when the request is updated", async () => {
        const { requests } = await setup();
        const old = new Date(Date.now() - 61 * 60 * 1000).toISOString();
        const recent = new Date(Date.now() - 59 * 60 * 1000).toISOString();
        await requests.update("group-aaaa", {
            touchedMenuIds: { "menu-old": old, "menu-recent": recent }
        });
        const fresh = new Date().toISOString();
        await requests.update("group-aaaa", { touchedMenuIds: { "menu-new": fresh } });
        const request = (await requests.get("group-aaaa")).value!;
        expect(request.touchedMenuIds).toEqual({ "menu-recent": recent, "menu-new": fresh });
    });

    it("stores sync requested and suggested menus and keeps earlier ones", async () => {
        const { trigger, requests } = await setup();
        await requests.update("group-aaaa", { syncRequestedAt: { c2: "2026-01-01T00:00:00.000Z" } });
        const result = await trigger.execute({
            groupKeys: ["group-aaaa"],
            syncRequestedMenuIds: ["c1"],
            syncSuggestedMenuIds: ["c3"]
        });
        expect(result.isOk()).toBe(true);
        const request = (await requests.get("group-aaaa")).value!;
        expect(Object.keys(request.syncRequestedAt).sort()).toEqual(["c1", "c2"]);
        expect(request.syncRequestedAt.c2).toBe("2026-01-01T00:00:00.000Z");
        expect(Object.keys(request.syncSuggestedAt)).toEqual(["c3"]);
    });

    it("applies the sync maps again when a racing write dropped them", async () => {
        const { trigger, requests } = await setup();
        dropHooks.dropMaps = 1;
        const result = await trigger.execute({
            groupKeys: ["group-aaaa"],
            syncRequestedMenuIds: ["c1"]
        });
        expect(result.isOk()).toBe(true);
        expect(dropHooks.updates).toHaveLength(2);
        const request = (await requests.get("group-aaaa")).value!;
        expect(Object.keys(request.syncRequestedAt)).toEqual(["c1"]);
    });

    it("applies a sync entry again when a racer put it back with an earlier time", async () => {
        const { trigger, requests } = await setup();
        dropHooks.restoreEarlier = true;
        const result = await trigger.execute({
            groupKeys: ["group-aaaa"],
            syncRequestedMenuIds: ["c1"]
        });
        expect(result.isOk()).toBe(true);
        expect(dropHooks.updates).toHaveLength(2);
        const request = (await requests.get("group-aaaa")).value!;
        expect(Date.parse(request.syncRequestedAt.c1)).toBeGreaterThan(Date.parse("2000-01-01"));
    });

    it("merges syncHandledAt and removes a syncErrors entry on null", async () => {
        const { owners } = await setup();
        const at = "2026-01-01T00:00:00.000Z";
        await owners.update("group-aaaa", {
            syncHandledAt: { c1: at },
            syncErrors: { c1: { message: "boom", at }, c2: { message: "bad", at } }
        });
        await owners.update("group-aaaa", { syncHandledAt: { c2: at }, syncErrors: { c1: null } });
        const owner = await ownerOf(owners, "group-aaaa");
        expect(owner.syncHandledAt).toEqual({ c1: at, c2: at });
        expect(owner.syncErrors).toEqual({ c2: { message: "bad", at } });
    });
});
