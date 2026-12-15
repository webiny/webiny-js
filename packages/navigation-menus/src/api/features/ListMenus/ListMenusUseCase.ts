import { Result } from "@webiny/feature/api";
import { ListMenusRepository } from "./abstractions/index.js";
import { ListMenusUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { ListMenusInputSchema } from "./schema.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { MenuGroupRoot } from "~/api/domain/MenuGroupRoot.js";
import type { NavigationMenuListItem } from "./abstractions/index.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";

class ListMenusUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly repository: ListMenusRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly groups: MenuGroupRepository.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input = {}
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = ListMenusInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }

        const listResult = await this.repository.execute({
            search: parsed.data.search,
            language: parsed.data.language,
            limit: parsed.data.limit,
            after: parsed.data.after
        });
        if (listResult.isFail()) {
            return Result.fail(listResult.error);
        }
        const { items, meta } = listResult.value;

        if (items.length === 0) {
            return Result.ok({ items: [], meta });
        }

        const recordsResult = await this.settingsRecords.listByMenuIds(
            items.map(item => item.menu.menuId)
        );
        if (recordsResult.isFail()) {
            return Result.fail(recordsResult.error);
        }
        const recordsByMenuIdEntries = recordsResult.value.map(
            (record): [string, NavigationMenuSettingsRecord] => [record.menuId, record]
        );
        const recordsByMenuId = new Map(recordsByMenuIdEntries);

        const recordGroupIds = recordsResult.value.map(record => record.groupId);
        const groupIds = [...new Set(recordGroupIds)];
        const groupsResult = await this.groups.listByGroupIds(groupIds);
        if (groupsResult.isFail()) {
            return Result.fail(groupsResult.error);
        }
        const groupsByIdEntries = groupsResult.value.map((group): [string, NavigationMenuGroup] => [
            group.groupId,
            group
        ]);
        const groupsById = new Map(groupsByIdEntries);

        const listItems = items.map(({ menu, publishedRevisionId }): NavigationMenuListItem => {
            const record = recordsByMenuId.get(menu.menuId);
            const group = record ? groupsById.get(record.groupId) : undefined;

            return {
                menuId: menu.menuId,
                title: menu.title,
                language: menu.language,
                status: menu.status,
                version: menu.version,
                savedOn: menu.savedOn,
                savedBy: menu.savedBy,
                groupId: record && group ? record.groupId : "",
                slug: group ? group.slug : "",
                isRoot: MenuGroupRoot.isRoot(group, menu.menuId),
                duplicating: group?.duplicating ?? false,
                publishedRevisionId
            };
        });

        return Result.ok({ items: listItems, meta });
    }
}

export const ListMenusUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMenusUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        ListMenusRepository,
        MenuSettingsRecordRepository,
        MenuGroupRepository
    ]
});
