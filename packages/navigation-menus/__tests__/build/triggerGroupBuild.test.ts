import { describe, it, expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NoopTaskService } from "~tests/helpers/NoopTaskService.js";
import { FakeBuildTaskStatus } from "~tests/helpers/FakeBuildTaskStatus.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import {
    NAVIGATION_MENUS_BUILD_TASK,
    NAVIGATION_MENUS_REBUILD_ALL_TASK,
    REBUILD_ALL_GROUP_KEY
} from "~/api/domain/constants.js";

const setup = async () => {
    const { container } = await useHandler().handle();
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
});
