import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { GetNavigationSettingsUseCase } from "~/api/features/GetNavigationSettings/abstractions/index.js";
import { UpdateNavigationSettingsUseCase } from "~/api/features/UpdateNavigationSettings/abstractions/index.js";
import { GetMenuEffectiveSettingsUseCase } from "~/api/features/GetMenuEffectiveSettings/abstractions.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    const hash = (await container.resolve(GetNavigationSettingsUseCase).execute()).value!.hash;
    const settings = await container.resolve(UpdateNavigationSettingsUseCase).execute({
        hash,
        global: { baseUrl: "https://a.com", trailingSlash: "add" },
        languages: { de: { baseUrl: "https://a.de" } }
    });
    expect(settings.isOk()).toBe(true);
    const menu = (
        await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Main", slug: "main", language: "de" })
    ).value!.menu;
    const updated = await container.resolve(UpdateMenuUseCase).execute({
        menuId: menu.menuId,
        token: await tokenOf(container, menu.menuId),
        settings: { trailingSlash: "remove" }
    });
    expect(updated.isOk()).toBe(true);
    return { menuId: menu.menuId };
};

describe("GetMenuEffectiveSettingsUseCase", () => {
    it("returns the winner per key with its source and every level", async () => {
        const { menuId } = await setup();
        const { container } = await useHandler().handle();
        const result = await container.resolve(GetMenuEffectiveSettingsUseCase).execute({ menuId });
        expect(result.isOk()).toBe(true);
        expect(result.value!.values).toEqual([
            { key: "baseUrl", value: "https://a.de", source: "language" },
            { key: "trailingSlash", value: "remove", source: "menu" }
        ]);
        expect(result.value!.levels.map(l => l.level)).toEqual(["menu", "language", "global"]);
    });

    it("works with menu read but no settings permission", async () => {
        const { menuId } = await setup();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r" }]
        }).handle();
        const result = await container.resolve(GetMenuEffectiveSettingsUseCase).execute({ menuId });
        expect(result.isOk()).toBe(true);
        expect(result.value!.values.map(v => v.key)).toEqual(["baseUrl", "trailingSlash"]);
    });

    it("rejects an identity without menu read", async () => {
        const { menuId } = await setup();
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.settings", rwd: "r" }]
        }).handle();
        const result = await container.resolve(GetMenuEffectiveSettingsUseCase).execute({ menuId });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});
