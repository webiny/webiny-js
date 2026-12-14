import { Result } from "@webiny/feature/api";
import { GetMenuSourceChangesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { GetMenuRepository } from "~/api/features/GetMenu/abstractions.js";
import { MenuLanguageMapper } from "~/api/features/MenuLanguageMapper/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions.js";
import { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { diffSourceChanges } from "~/api/domain/diffSourceChanges.js";
import { toSourceTree } from "~/api/domain/sourceTree.js";
import { flattenNodes } from "~/api/domain/tree.js";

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
            return Result.fail(
                NavigationMenuPersistenceError.from(
                    new Error(
                        `Group "${record.groupId}" of navigation menu "${menuId}" is missing.`
                    )
                )
            );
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

        const copyResult = await this.getMenu.execute({ menuId });
        if (copyResult.isFail()) {
            return Result.fail(copyResult.error);
        }
        const copy = copyResult.value.menu;
        if (!copy.language) {
            return Result.fail(new NavigationMenuNotACopyError(menuId));
        }

        const sourceTree = toSourceTree(sourceResult.value.menu.tree);
        const sourceNodes = flattenNodes(sourceTree);
        const mappedResult = await this.mapper.execute(sourceNodes, copy.language);
        if (mappedResult.isFail()) {
            return Result.fail(mappedResult.error);
        }

        const translatableFieldIds = this.nodeFields
            .list()
            .filter(field => field.translatable)
            .map(field => field.fieldId);
        const changes = diffSourceChanges({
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
