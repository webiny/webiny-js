import { Result } from "@webiny/feature/api";
import { PreviewMenuCopyUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { MenuCopyPreview } from "./abstractions.js";
import { CreateMenuCopyInputSchema } from "~/api/features/CreateMenuCopy/schema.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions.js";
import { GroupMembersRepository } from "~/api/features/GroupMembers/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuLanguageMapper } from "~/api/features/MenuLanguageMapper/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";
import { cloneMenuTree } from "~/api/domain/cloneMenuTree.js";
import { toSourceTree } from "~/api/domain/sourceTree.js";
import { countTranslationFlags } from "~/api/domain/translationFlags.js";
import { flattenNodes } from "~/api/domain/tree.js";

/** A dry run of CreateMenuCopyUseCase: the same read, map and clone steps, nothing is written. */
class PreviewMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly groupMembers: GroupMembersRepository.Interface,
        private readonly listLatestMenus: ListLatestMenusRepository.Interface,
        private readonly mapper: MenuLanguageMapper.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<MenuCopyPreview, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = CreateMenuCopyInputSchema.pick({ menuId: true, language: true }).safeParse(
            input
        );
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { menuId, language } = parsed.data;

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
        const latestResult = await this.listLatestMenus.execute(
            membersResult.value.map(member => member.menuId)
        );
        if (latestResult.isFail()) {
            return Result.fail(latestResult.error);
        }
        const languageTaken = [source, ...latestResult.value].some(
            item => item.language === language
        );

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

        const mapped = sourceNodes.filter(
            node =>
                this.nodeTypes.get(node.type)?.languageAware &&
                mappedResult.value.get(node.id) !== null &&
                mappedResult.value.get(node.id) !== undefined
        ).length;

        return Result.ok({ ...countTranslationFlags(tree), mapped, languageTaken });
    }
}

export const PreviewMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: PreviewMenuCopyUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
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
