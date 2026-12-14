import { Result } from "@webiny/feature/api";
import { PrepareMenuCopy as Abstraction } from "./abstractions.js";
import type { PreparedMenuCopy } from "./abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions.js";
import { GroupMembersRepository } from "~/api/features/GroupMembers/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuLanguageMapper } from "~/api/features/MenuLanguageMapper/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { cloneMenuTree } from "~/api/domain/cloneMenuTree.js";
import { toSourceTree } from "~/api/domain/sourceTree.js";
import { flattenNodes } from "~/api/domain/tree.js";

/** Reads the group's source menu and builds the clone tree for a language. Writes nothing, checks no permission. */
class PrepareMenuCopyImpl implements Abstraction.Interface {
    constructor(
        private readonly groups: MenuGroupRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly groupMembers: GroupMembersRepository.Interface,
        private readonly listLatestMenus: ListLatestMenusRepository.Interface,
        private readonly mapper: MenuLanguageMapper.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface
    ) {}

    async execute(input: Abstraction.Input): Promise<Result<PreparedMenuCopy, Abstraction.Error>> {
        const { menuId, language } = input;

        const recordResult = await this.settingsRecords.get(menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        if (!recordResult.value) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }
        const { groupId } = recordResult.value;

        const groupResult = await this.groups.get(groupId);
        if (groupResult.isFail()) {
            return Result.fail(groupResult.error);
        }
        if (!groupResult.value) {
            return Result.fail(new NavigationMenuNotFoundError(groupId));
        }
        const rootMenuId = groupResult.value.rootMenuId;

        let sourceResult = await this.getMenu.execute({
            menuId: rootMenuId,
            revision: "published"
        });
        if (sourceResult.isFail() && sourceResult.error instanceof NavigationMenuNotFoundError) {
            sourceResult = await this.getMenu.execute({ menuId: rootMenuId, revision: "latest" });
        }
        if (sourceResult.isFail()) {
            return Result.fail(sourceResult.error);
        }
        const source = sourceResult.value.menu;

        const membersResult = await this.groupMembers.execute(groupId);
        if (membersResult.isFail()) {
            return Result.fail(membersResult.error);
        }
        const memberMenuIds = membersResult.value.map(member => member.menuId);
        const latestResult = await this.listLatestMenus.execute(memberMenuIds);
        if (latestResult.isFail()) {
            return Result.fail(latestResult.error);
        }
        const holder = [source, ...latestResult.value].find(item => item.language === language);

        const sourceTree = toSourceTree(source.tree);
        const sourceNodes = flattenNodes(sourceTree);
        const mappedResult = await this.mapper.execute(sourceNodes, language);
        if (mappedResult.isFail()) {
            return Result.fail(mappedResult.error);
        }

        const tree = cloneMenuTree({
            sourceTree,
            mapped: mappedResult.value,
            getType: type => this.nodeTypes.get(type),
            translatableFieldIds: this.nodeFields
                .list()
                .filter(field => field.translatable)
                .map(field => field.fieldId)
        });

        return Result.ok({
            group: groupResult.value,
            source,
            sourceTree,
            takenBy: holder?.menuId,
            mapped: mappedResult.value,
            tree
        });
    }
}

export const PrepareMenuCopy = Abstraction.createImplementation({
    implementation: PrepareMenuCopyImpl,
    dependencies: [
        MenuGroupRepository,
        MenuSettingsRecordRepository,
        GetMenuRepository,
        GroupMembersRepository,
        ListLatestMenusRepository,
        MenuLanguageMapper,
        NodeTypeRegistry,
        NodeFieldRegistry
    ]
});
