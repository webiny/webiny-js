import { expect } from "vitest";
import type { Container } from "@webiny/di";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { PublishEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { CreatePublishEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { CreateMenuRepository } from "~/api/features/CreateMenu/abstractions/index.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";

export const groupNode = (id: string, children: NavigationMenuNode[] = []): NavigationMenuNode => ({
    id,
    type: "group",
    title: id,
    data: {},
    extensions: {},
    children
});

export const tokenOf = async (container: Container, menuId: string): Promise<MenuEditToken> => {
    return (await container.resolve(GetMenuUseCase).execute({ menuId })).value!.token;
};

export const getLatestEntry = async (container: Container, menuId: string) => {
    const model = (await container.resolve(GetModelRepository).execute(NAVIGATION_MENU_MODEL_ID))
        .value!;
    const latest = (
        await container
            .resolve(GetLatestRevisionByEntryIdRepository)
            .execute<NavigationMenuValues>(model, { id: menuId })
    ).value!;
    return { model, latest };
};

export const publishLatest = async (container: Container, menuId: string): Promise<void> => {
    const { model, latest } = await getLatestEntry(container, menuId);
    const { entry } = (
        await container
            .resolve(CreatePublishEntryDataFactory)
            .create<NavigationMenuValues>(model, latest)
    ).value!;
    const published = await container
        .resolve(PublishEntryRepository)
        .execute<NavigationMenuValues>(model, entry);
    expect(published.isOk()).toBe(true);
};

/**
 * A language copy in the root's group. `CreateMenuUseCase` always starts a new group, so the
 * copy is written through the repositories.
 */
export const createCopy = async (
    container: Container,
    rootMenuId: string,
    language: string,
    tree: NavigationMenuNode[] = []
): Promise<NavigationMenu> => {
    const records = container.resolve(MenuSettingsRecordRepository);
    const rootRecord = (await records.get(rootMenuId)).value!;
    const nodes = FlatNodes.flatten(tree);
    const created = await container
        .resolve(CreateMenuRepository)
        .execute({ title: `Copy ${language}`, language, nodes });
    expect(created.isOk()).toBe(true);
    const menu = StoredMenuReader.toMenu(created.value!).value!;
    const record = await records.create({
        menuId: menu.menuId,
        groupId: rootRecord.groupId
    });
    expect(record.isOk()).toBe(true);
    return menu;
};
