import { Result } from "@webiny/feature/api";
import { GetMenuRepository } from "./abstractions.js";
import { GetMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

class GetMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly repository: GetMenuRepository.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const menuResult = await this.repository.execute(input);
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const { menu, publishedRevisionId, token } = menuResult.value;

        const recordResult = await this.settingsRecords.get(menu.menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        const record = recordResult.value;
        if (!record) {
            return Result.fail(
                NavigationMenuPersistenceError.from(
                    new Error(`Settings record of navigation menu "${menu.menuId}" is missing.`)
                )
            );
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
                        `Group "${record.groupId}" of navigation menu "${menu.menuId}" is missing.`
                    )
                )
            );
        }

        return Result.ok({ menu, group, record, publishedRevisionId, token });
    }
}

export const GetMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetMenuRepository,
        MenuGroupRepository,
        MenuSettingsRecordRepository
    ]
});
