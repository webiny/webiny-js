import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { ChangeMenuSlugUseCase } from "~/api/features/ChangeMenuSlug/abstractions/index.js";
import { NavigationMenuGroupAfterSlugChangeEventHandler } from "~/api/features/ChangeMenuSlug/abstractions/index.js";
import type { NavigationMenuGroupAfterSlugChangePayload } from "~/api/features/ChangeMenuSlug/abstractions/index.js";
import { MenuGroupSlugLock } from "~/api/features/MenuGroupSlugLock/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";

class LockedMenuGroupSlugLockImpl implements MenuGroupSlugLock.Interface {
    constructor(private readonly decoratee: MenuGroupSlugLock.Interface) {}
    async isLocked(): Promise<boolean> {
        void this.decoratee;
        return true;
    }
}

const LockedMenuGroupSlugLock = MenuGroupSlugLock.createDecorator({
    decorator: LockedMenuGroupSlugLockImpl,
    dependencies: []
});

const setup = async (locked = false) => {
    const recorded: NavigationMenuGroupAfterSlugChangePayload[] = [];

    class AfterSlugChangeHandlerImpl
        implements NavigationMenuGroupAfterSlugChangeEventHandler.Interface
    {
        async handle(event: NavigationMenuGroupAfterSlugChangeEventHandler.Event) {
            recorded.push(event.payload);
        }
    }
    const AfterSlugChangeHandler =
        NavigationMenuGroupAfterSlugChangeEventHandler.createImplementation({
            implementation: AfterSlugChangeHandlerImpl,
            dependencies: []
        });

    const { container } = await useHandler({
        register: c => {
            c.register(AfterSlugChangeHandler);
            if (locked) {
                c.registerDecorator(LockedMenuGroupSlugLock);
            }
        }
    }).handle();
    const menu = (
        await container.resolve(CreateMenuUseCase).execute({ title: "Main", slug: "main" })
    ).value!.menu;
    return { container, menu, recorded };
};

describe("ChangeMenuSlugUseCase", () => {
    it("changes to a free slug and fires the event with the previous slug", async () => {
        const { container, menu, recorded } = await setup();
        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "primary" });

        expect(result.isOk()).toBe(true);
        expect(result.value!.slug).toBe("primary");
        const group = (await container.resolve(MenuGroupRepository).get(menu.menuId)).value!;
        expect(group.slug).toBe("primary");
        expect(recorded).toEqual([{ groupId: menu.menuId, slug: "primary", previousSlug: "main" }]);
    });

    it("is ok and silent when the slug is unchanged", async () => {
        const { container, menu, recorded } = await setup();
        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "main" });
        expect(result.isOk()).toBe(true);
        expect(result.value!.slug).toBe("main");
        expect(recorded).toHaveLength(0);
    });

    it("is ok and silent for an unchanged slug on a locked group", async () => {
        const { container, menu, recorded } = await setup(true);
        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "main" });
        expect(result.isOk()).toBe(true);
        expect(result.value!.slug).toBe("main");
        expect(recorded).toHaveLength(0);
    });

    it("fails for a duplicating group before any write", async () => {
        const { container, menu, recorded } = await setup();
        await container.resolve(MenuGroupRepository).update(menu.menuId, { duplicating: true });

        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "primary" });

        expect(result.error!.code).toBe("NavigationMenus/Menu/Duplicating");
        expect(result.error!.message).toBe(
            `Navigation menu group "${menu.menuId}" is being duplicated.`
        );
        const group = (await container.resolve(MenuGroupRepository).get(menu.menuId)).value!;
        expect(group.slug).toBe("main");
        expect(recorded).toHaveLength(0);
    });

    it("is ok and silent for an unchanged slug on a duplicating group", async () => {
        const { container, menu, recorded } = await setup();
        await container.resolve(MenuGroupRepository).update(menu.menuId, { duplicating: true });

        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "main" });

        expect(result.isOk()).toBe(true);
        expect(recorded).toHaveLength(0);
    });

    it("fails for a taken slug", async () => {
        const { container, menu, recorded } = await setup();
        await container.resolve(CreateMenuUseCase).execute({ title: "Other", slug: "other" });
        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "other" });
        expect(result.error!.code).toBe("NavigationMenus/MenuGroup/SlugTaken");
        expect(recorded).toHaveLength(0);
    });

    it("fails when the slug is locked", async () => {
        const { container, menu, recorded } = await setup(true);
        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "primary" });
        expect(result.error!.code).toBe("NavigationMenus/MenuGroup/SlugLocked");
        expect((await container.resolve(MenuGroupRepository).get(menu.menuId)).value!.slug).toBe(
            "main"
        );
        expect(recorded).toHaveLength(0);
    });

    it("fails for an invalid slug", async () => {
        const { container, menu } = await setup();
        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: menu.menuId, slug: "Not Valid" });
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });

    it("fails for an unknown group", async () => {
        const { container } = await setup();
        const result = await container
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: "missing", slug: "primary" });
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("fails without edit permission", async () => {
        const { container: restricted } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "rd", pw: "pu" }]
        }).handle();
        const result = await restricted
            .resolve(ChangeMenuSlugUseCase)
            .execute({ groupId: "any", slug: "primary" });
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});
