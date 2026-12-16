import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { ChangeMenuSyncModeUseCase } from "~/api/features/ChangeMenuSyncMode/abstractions.js";
import { GetMenuCopiesUseCase } from "~/api/features/GetMenuCopies/abstractions.js";
import { GetMenuSourceChangesUseCase } from "~/api/features/GetMenuSourceChanges/abstractions.js";
import { SyncMenuCopyUseCase } from "~/api/features/SyncMenuCopy/abstractions.js";
import { DetachMenuCopyUseCase } from "~/api/features/DetachMenuCopy/abstractions.js";
import { DuplicateMenuGroupUseCase } from "~/api/features/DuplicateMenuGroup/abstractions.js";
import { RetryMenuGroupDuplicateUseCase } from "~/api/features/RetryMenuGroupDuplicate/abstractions.js";
import { GetMenuGroupDuplicateStatusUseCase } from "~/api/features/GetMenuGroupDuplicateStatus/abstractions.js";
import { CheckMenuSlugUseCase } from "~/api/features/CheckMenuSlug/abstractions.js";
import { RestoreMenuNodesUseCase } from "~/api/features/RestoreMenuNodes/abstractions.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { PreviewMenuCopyUseCase } from "~/api/features/PreviewMenuCopy/abstractions.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { GetCodeChangesUseCase } from "~/api/features/GetCodeChanges/abstractions.js";
import { ListMenuSummariesUseCase } from "~/api/features/ListMenuSummaries/abstractions.js";
import { PreviewListNodesUseCase } from "~/api/features/PreviewListNodes/abstractions.js";

const resolve = async (permissions?: SecurityPermission[]) => {
    const { container } = await useHandler({ permissions }).handle();
    return container.resolve(NavigationMenuPermissions);
};

describe("NavigationMenuPermissions", () => {
    it("grants everything with default permissions", async () => {
        const permissions = await resolve();
        expect(await permissions.canRead("menu")).toBe(true);
        expect(await permissions.canCreate("menu")).toBe(true);
        expect(await permissions.canEdit("menu")).toBe(true);
        expect(await permissions.canDelete("menu")).toBe(true);
        expect(await permissions.canPublish("menu")).toBe(true);
        expect(await permissions.canUnpublish("menu")).toBe(true);
    });

    it("grants only read with rwd: r", async () => {
        const permissions = await resolve([{ name: "navigationMenus.menu", rwd: "r" }]);
        expect(await permissions.canRead("menu")).toBe(true);
        expect(await permissions.canCreate("menu")).toBe(false);
        expect(await permissions.canEdit("menu")).toBe(false);
        expect(await permissions.canDelete("menu")).toBe(false);
        expect(await permissions.canPublish("menu")).toBe(false);
        expect(await permissions.canUnpublish("menu")).toBe(false);
    });

    it("denies unpublish with pw: p", async () => {
        const permissions = await resolve([{ name: "navigationMenus.menu", rwd: "rwd", pw: "p" }]);
        expect(await permissions.canPublish("menu")).toBe(true);
        expect(await permissions.canUnpublish("menu")).toBe(false);
    });
});

describe("CreateMenuCopyUseCase permissions", () => {
    const createRoot = async () => {
        const { container } = await useHandler().handle();
        const root = (
            await container
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en" })
        ).value!.menu;
        return root;
    };

    it("is not authorized without read", async () => {
        const root = await createRoot();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w", pw: "pu" }]
        }).handle();
        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de", syncMode: "publish" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("is not authorized without create", async () => {
        const root = await createRoot();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r", pw: "pu" }]
        }).handle();
        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de", syncMode: "manual" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("is not authorized for a publishing mode without publish", async () => {
        const root = await createRoot();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "rwd" }]
        }).handle();
        const create = container.resolve(CreateMenuCopyUseCase);
        for (const syncMode of ["publish", "publishWhenTranslated", undefined] as const) {
            const result = await create.execute({ menuId: root.menuId, language: "de", syncMode });
            expect(result.isFail()).toBe(true);
            expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
        }
        const allowed = await create.execute({
            menuId: root.menuId,
            language: "de",
            syncMode: "draft"
        });
        expect(allowed.isOk()).toBe(true);
    });
});

describe("PreviewMenuCopyUseCase permissions", () => {
    it("is not authorized without read", async () => {
        const { container: admin } = await useHandler().handle();
        const root = (
            await admin
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en" })
        ).value!.menu;
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        const result = await container
            .resolve(PreviewMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("needs read only", async () => {
        const { container: admin } = await useHandler().handle();
        const root = (
            await admin
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en" })
        ).value!.menu;
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r" }]
        }).handle();
        const result = await container
            .resolve(PreviewMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de" });
        expect(result.isOk()).toBe(true);
    });
});

describe("ChangeMenuSyncModeUseCase permissions", () => {
    const createCopy = async () => {
        const { container: admin } = await useHandler().handle();
        const root = (
            await admin
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en" })
        ).value!.menu;
        const copy = (
            await admin
                .resolve(CreateMenuCopyUseCase)
                .execute({ menuId: root.menuId, language: "de", syncMode: "draft" })
        ).value!.menu;
        return copy;
    };

    it("is not authorized without edit", async () => {
        const copy = await createCopy();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r", pw: "pu" }]
        }).handle();
        const result = await container
            .resolve(ChangeMenuSyncModeUseCase)
            .execute({ menuId: copy.menuId, syncMode: "manual" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("is not authorized for a publishing mode without publish", async () => {
        const copy = await createCopy();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "rwd" }]
        }).handle();
        const change = container.resolve(ChangeMenuSyncModeUseCase);
        for (const syncMode of ["publish", "publishWhenTranslated"] as const) {
            const result = await change.execute({ menuId: copy.menuId, syncMode });
            expect(result.isFail()).toBe(true);
            expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
        }
        const allowed = await change.execute({ menuId: copy.menuId, syncMode: "manual" });
        expect(allowed.isOk()).toBe(true);
    });
});

describe("SyncMenuCopyUseCase and RestoreMenuNodesUseCase permissions", () => {
    const createCopy = async () => {
        const { container: admin } = await useHandler().handle();
        const root = (
            await admin
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en" })
        ).value!.menu;
        const copy = (
            await admin
                .resolve(CreateMenuCopyUseCase)
                .execute({ menuId: root.menuId, language: "de", syncMode: "draft" })
        ).value!.menu;
        return { copy, token: await tokenOf(admin, copy.menuId) };
    };

    it("sync is not authorized without edit", async () => {
        const { copy } = await createCopy();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r", pw: "pu" }]
        }).handle();
        const result = await container.resolve(SyncMenuCopyUseCase).execute(copy.menuId);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("restore is not authorized without edit", async () => {
        const { copy, token } = await createCopy();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r", pw: "pu" }]
        }).handle();
        const result = await container
            .resolve(RestoreMenuNodesUseCase)
            .execute({ menuId: copy.menuId, nodeIds: ["node-aaaaaa"], token });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("GetMenuCopiesUseCase permissions", () => {
    it("is not authorized without read", async () => {
        const { container: admin } = await useHandler().handle();
        const root = (
            await admin
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en" })
        ).value!.menu;
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        const result = await container.resolve(GetMenuCopiesUseCase).execute(root.menuId);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("GetMenuSourceChangesUseCase permissions", () => {
    it("is not authorized without read", async () => {
        const { container: admin } = await useHandler().handle();
        const root = (
            await admin
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en" })
        ).value!.menu;
        const copy = (
            await admin
                .resolve(CreateMenuCopyUseCase)
                .execute({ menuId: root.menuId, language: "de", syncMode: "manual" })
        ).value!.menu;
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        const result = await container.resolve(GetMenuSourceChangesUseCase).execute(copy.menuId);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("DetachMenuCopyUseCase permissions", () => {
    it("is not authorized without edit", async () => {
        const { container: admin } = await useHandler().handle();
        const root = (
            await admin
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en" })
        ).value!.menu;
        const copy = (
            await admin
                .resolve(CreateMenuCopyUseCase)
                .execute({ menuId: root.menuId, language: "de", syncMode: "manual" })
        ).value!.menu;
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r", pw: "pu" }]
        }).handle();
        const result = await container
            .resolve(DetachMenuCopyUseCase)
            .execute({ menuId: copy.menuId, slug: "haupt" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("CheckMenuSlugUseCase permissions", () => {
    it("is not authorized without read", async () => {
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        const result = await container.resolve(CheckMenuSlugUseCase).execute({ slug: "main" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("Duplicate menu group permissions", () => {
    const setupRoot = async () => {
        const { container: admin } = await useHandler().handle();
        return (
            await admin
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en" })
        ).value!.menu;
    };

    it("duplicate is not authorized without create", async () => {
        const root = await setupRoot();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r", pw: "pu" }]
        }).handle();
        const result = await container
            .resolve(DuplicateMenuGroupUseCase)
            .execute({ menuId: root.menuId, slug: "main-two", title: "Main two" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("duplicate is not authorized without read", async () => {
        const root = await setupRoot();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w", pw: "pu" }]
        }).handle();
        const result = await container
            .resolve(DuplicateMenuGroupUseCase)
            .execute({ menuId: root.menuId, slug: "main-two", title: "Main two" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("retry is not authorized without create", async () => {
        const root = await setupRoot();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r", pw: "pu" }]
        }).handle();
        const result = await container.resolve(RetryMenuGroupDuplicateUseCase).execute(root.menuId);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("status is not authorized without read", async () => {
        const root = await setupRoot();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        const result = await container
            .resolve(GetMenuGroupDuplicateStatusUseCase)
            .execute(root.menuId);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("ListMenuSummariesUseCase permissions", () => {
    it("is not authorized without read", async () => {
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        const result = await container.resolve(ListMenuSummariesUseCase).execute();
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("GetCodeChangesUseCase permissions", () => {
    it("is not authorized without settings read", async () => {
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "rwd" }]
        }).handle();
        const result = await container.resolve(GetCodeChangesUseCase).execute();
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("PreviewListNodesUseCase permissions", () => {
    const input: PreviewListNodesUseCase.Input = {
        nodes: [
            {
                id: "list-one",
                type: "testList",
                title: "List",
                data: {},
                extensions: {},
                children: []
            }
        ]
    };

    it("is not authorized without menu access", async () => {
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.settings", rwd: "rwd" }]
        }).handle();
        const result = await container.resolve(PreviewListNodesUseCase).execute(input);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("is not authorized with read-only menu access", async () => {
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r" }]
        }).handle();
        const result = await container.resolve(PreviewListNodesUseCase).execute(input);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});
