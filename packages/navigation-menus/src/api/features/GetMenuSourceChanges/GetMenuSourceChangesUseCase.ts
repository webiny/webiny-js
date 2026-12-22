import { Result } from "@webiny/feature/api";
import { GetMenuSourceChangesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions/index.js";
import { MenuLanguageMapper } from "~/api/features/MenuLanguageMapper/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions/index.js";
import { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { MenuSourceChanges } from "~/api/domain/MenuSourceChanges.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";

class GetMenuSourceChangesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly getMenu: GetMenuRepository.Interface,
        private readonly mapper: MenuLanguageMapper.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface
    ) {}

    async execute(
        menuId: string
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const recordResult = await this.settingsRecords.get(menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        const record = recordResult.value;
        if (!record) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }
        if (!record.source) {
            return Result.fail(new NavigationMenuNotACopyError(menuId));
        }

        const groupResult = await this.groups.get(record.groupId);
        if (groupResult.isFail()) {
            return Result.fail(groupResult.error);
        }
        const group = groupResult.value;
        if (!group) {
            return Result.fail(NavigationMenuPersistenceError.groupMissing(record.groupId, menuId));
        }

        const sourceResult = await this.getMenu.execute({
            menuId: group.rootMenuId,
            revision: "published"
        });
        if (sourceResult.isFail()) {
            if (sourceResult.error instanceof NavigationMenuNotFoundError) {
                return Result.ok([]);
            }
            return Result.fail(sourceResult.error);
        }
        const sourceMenuResult = StoredMenuReader.toMenu(sourceResult.value.menu);
        if (sourceMenuResult.isFail()) {
            return Result.fail(sourceMenuResult.error);
        }

        const copyResult = await this.getMenu.execute({ menuId });
        if (copyResult.isFail()) {
            return Result.fail(copyResult.error);
        }
        const copyMenuResult = StoredMenuReader.toMenu(copyResult.value.menu);
        if (copyMenuResult.isFail()) {
            return Result.fail(copyMenuResult.error);
        }
        const copy = copyMenuResult.value;
        if (!copy.language) {
            return Result.fail(new NavigationMenuNotACopyError(menuId));
        }

        const sourceTree = MenuTree.toSourceTree(sourceMenuResult.value.tree);
        const sourceNodes = MenuTree.flatten(sourceTree);
        const mappedResult = await this.mapper.execute(sourceNodes, copy.language);
        if (mappedResult.isFail()) {
            return Result.fail(mappedResult.error);
        }

        const translatableFieldIds = this.nodeFields
            .list()
            .filter(field => field.translatable)
            .map(field => field.fieldId);
        const changes = MenuSourceChanges.diff({
            sourceTree,
            copyTree: copy.tree,
            mapped: mappedResult.value,
            translatableFieldIds
        });

        return Result.ok(changes);
    }
}

export const GetMenuSourceChangesUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuSourceChangesUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuSettingsRecordRepository,
        MenuGroupRepository,
        GetMenuRepository,
        MenuLanguageMapper,
        NodeFieldRegistry
    ]
});
