import { describe, it, expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NoopTaskService } from "~tests/helpers/NoopTaskService.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions.js";
import { PublishMenuUseCase } from "~/api/features/PublishMenu/abstractions.js";
import { UnpublishMenuUseCase } from "~/api/features/UnpublishMenu/abstractions.js";
import { DeleteMenuUseCase } from "~/api/features/DeleteMenu/abstractions.js";
import { ChangeMenuSlugUseCase } from "~/api/features/ChangeMenuSlug/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import {
    NavigationMenuSlugLockedError,
    NavigationMenuSlugTakenError
} from "~/api/domain/errors.js";
import { NAVIGATION_MENUS_BUILD_TASK } from "~/api/domain/constants.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    const menu = (
        await container.resolve(CreateMenuUseCase).execute({ title: "Main", slug: "main" })
    ).value!.menu;
    return {
        container,
        menu,
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

describe("menu lifecycle build triggers", () => {
    it("starts one build for the group when a menu is published", async () => {
        const { container, menu, tasks } = await setup();
        const result = await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(1);
        expect(tasks.triggered[0].definition).toBe(NAVIGATION_MENUS_BUILD_TASK);
        expect((tasks.triggered[0].input as { groupKey: string }).groupKey).toBe(menu.menuId);
        const request = (await container.resolve(GroupRequestRepository).get(menu.menuId)).value!;
        expect(Object.keys(request.touchedMenuIds)).toEqual([menu.menuId]);
    });

    it("starts no build for a system-origin publish", async () => {
        const { container, menu, tasks } = await setup();
        const result = await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            origin: "system"
        });
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(0);
    });

    it("starts one build for the group when a menu is unpublished", async () => {
        const { container, menu, tasks } = await setup();
        await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            origin: "system"
        });
        const result = await container.resolve(UnpublishMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId)
        });
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(1);
        expect((tasks.triggered[0].input as { groupKey: string }).groupKey).toBe(menu.menuId);
    });

    it("starts one build and records the deleted menu when a menu is deleted", async () => {
        const { container, menu, tasks } = await setup();
        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(1);
        expect((tasks.triggered[0].input as { groupKey: string }).groupKey).toBe(menu.menuId);
        const request = (await container.resolve(GroupRequestRepository).get(menu.menuId)).value!;
        expect(Object.keys(request.deletedMenuIds)).toEqual([menu.menuId]);
    });

    it("starts one build for the group when the slug changes", async () => {
        const { container, menu, tasks } = await setup();
        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "primary" });
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(1);
        expect((tasks.triggered[0].input as { groupKey: string }).groupKey).toBe(menu.menuId);
    });

    it("does not fail the publish when the trigger fails", async () => {
        const { container, menu, tasks } = await setup();
        tasks.nextFailure = new Error("queue down");
        const result = await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(0);
    });

    it("locks the slug after a build and allows the change before", async () => {
        const { container, menu } = await setup();
        const changed = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "primary" });
        expect(changed.isOk()).toBe(true);

        await container.resolve(GroupOwnerRepository).update(menu.menuId, { everBuilt: true });
        const locked = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "secondary" });
        expect(locked.isFail()).toBe(true);
        expect(locked.error).toBeInstanceOf(NavigationMenuSlugLockedError);
    });

    it("refuses a slug held by another group's build on create and slug change", async () => {
        const { container, menu } = await setup();
        const saved = await container.resolve(MenuBuildRepository).save({
            menuId: "menu-foreign",
            groupId: "group-foreign",
            slug: "leftover",
            fingerprint: { nodeTypes: {}, nodeFields: "", settings: "", contributions: {} },
            resolvedTree: [],
            nodeIssues: {},
            builtAt: "2026-01-01T00:00:00.000Z"
        });
        expect(saved.isOk()).toBe(true);

        const created = await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Other", slug: "leftover" });
        expect(created.isFail()).toBe(true);
        expect(created.error).toBeInstanceOf(NavigationMenuSlugTakenError);

        const changed = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "leftover" });
        expect(changed.isFail()).toBe(true);
        expect(changed.error).toBeInstanceOf(NavigationMenuSlugTakenError);
    });
});
