import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { PublishMenuUseCase } from "~/api/features/PublishMenu/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { DeleteMenuUseCase } from "~/api/features/DeleteMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { DeleteMenuRevisionUseCase } from "~/api/features/DeleteMenuRevision/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import { ChangeMenuSlugUseCase } from "~/api/features/ChangeMenuSlug/abstractions/index.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { NavigationMenuSlugLockedError } from "~/api/domain/errors.js";
import { NavigationMenuSlugTakenError } from "~/api/domain/errors.js";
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
        const input = tasks.triggered[0].input as BuildGroupTaskInput;
        expect(input.groupKey).toBe(menu.menuId);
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
        const input = tasks.triggered[0].input as BuildGroupTaskInput;
        expect(input.groupKey).toBe(menu.menuId);
    });

    it("starts one build and records the deleted menu when a menu is deleted", async () => {
        const { container, menu, tasks } = await setup();
        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(1);
        const input = tasks.triggered[0].input as BuildGroupTaskInput;
        expect(input.groupKey).toBe(menu.menuId);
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
        const input = tasks.triggered[0].input as BuildGroupTaskInput;
        expect(input.groupKey).toBe(menu.menuId);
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
            resolvedNodes: [],
            nodeIssues: {},
            generatedWatchIds: [],
            targetTitles: "{}",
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

    describe("revision delete", () => {
        const deleteSecondRevisionOf = async (syncMode?: NavigationMenuSyncMode) => {
            const { container, menu, tasks } = await setup();
            const target =
                syncMode === undefined
                    ? menu
                    : (
                          await container
                              .resolve(CreateMenuCopyUseCase)
                              .execute({ menuId: menu.menuId, language: "de", syncMode })
                      ).value!.menu;
            const published = await container.resolve(PublishMenuUseCase).execute({
                revisionId: target.id,
                origin: "system"
            });
            expect(published.isOk()).toBe(true);
            const updated = await container.resolve(UpdateMenuUseCase).execute({
                menuId: target.menuId,
                token: await tokenOf(container, target.menuId),
                title: "Second"
            });
            expect(updated.isOk()).toBe(true);
            const deleted = await container
                .resolve(DeleteMenuRevisionUseCase)
                .execute(updated.value!.menu.id);
            expect(deleted.isOk()).toBe(true);
            const request = (await container.resolve(GroupRequestRepository).get(menu.menuId))
                .value;
            return { menuId: target.menuId, request, tasks };
        };

        it("requests a forced sync when a revision of a publish copy is deleted", async () => {
            const { menuId, request } = await deleteSecondRevisionOf("publish");
            expect(Object.keys(request!.syncRequestedAt)).toEqual([menuId]);
            expect(request!.syncSuggestedAt).toEqual({});
        });

        it("only suggests a sync when a revision of a manual copy is deleted", async () => {
            const { menuId, request } = await deleteSecondRevisionOf("manual");
            expect(Object.keys(request!.syncSuggestedAt)).toEqual([menuId]);
            expect(request!.syncRequestedAt).toEqual({});
        });

        it("triggers no sync when a revision of a root is deleted", async () => {
            const { request } = await deleteSecondRevisionOf();
            expect(request?.syncRequestedAt ?? {}).toEqual({});
            expect(request?.syncSuggestedAt ?? {}).toEqual({});
        });
    });
});
