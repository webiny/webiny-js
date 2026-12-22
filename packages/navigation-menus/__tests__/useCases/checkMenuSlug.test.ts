import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CheckMenuSlugUseCase } from "~/api/features/CheckMenuSlug/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    const menu = (
        await container.resolve(CreateMenuUseCase).execute({ title: "Main", slug: "main" })
    ).value!.menu;
    return { container, menu, check: container.resolve(CheckMenuSlugUseCase) };
};

describe("CheckMenuSlugUseCase", () => {
    it("reports a free slug as available", async () => {
        const { check } = await setup();

        const result = await check.execute({ slug: "free-slug" });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ available: true });
    });

    it("reports a slug taken by another menu with that menu's title", async () => {
        const { check, menu } = await setup();

        const result = await check.execute({ slug: "main" });

        expect(result.value).toEqual({
            available: false,
            takenBy: { groupId: menu.menuId, rootMenuId: menu.menuId, title: "Main" }
        });
    });

    it("reports the slug of the given group itself as available", async () => {
        const { check, menu } = await setup();

        const result = await check.execute({ slug: "main", groupId: menu.menuId });

        expect(result.value).toEqual({ available: true });
    });

    it("reports a slug held by another group's build as taken", async () => {
        const { check, container, menu } = await setup();
        const saved = await container.resolve(MenuBuildRepository).save({
            menuId: menu.menuId,
            groupId: menu.menuId,
            slug: "leftover",
            fingerprint: { nodeTypes: {}, nodeFields: "", settings: "", contributions: {} },
            resolvedNodes: [],
            nodeIssues: {},
            generatedWatchIds: [],
            targetTitles: "{}",
            builtAt: "2026-01-01T00:00:00.000Z"
        });
        expect(saved.isOk()).toBe(true);

        const taken = await check.execute({ slug: "leftover" });
        expect(taken.value).toEqual({
            available: false,
            takenBy: { groupId: menu.menuId, rootMenuId: menu.menuId, title: "Main" }
        });

        const own = await check.execute({ slug: "leftover", groupId: menu.menuId });
        expect(own.value).toEqual({ available: true });
    });

    it("rejects an invalid slug", async () => {
        const { check } = await setup();

        const result = await check.execute({ slug: "Not Valid!" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });
});
