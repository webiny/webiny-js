import { Result } from "@webiny/feature/api";
import { SyncMenuCopyUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";

class SyncMenuCopyUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface
    ) {}

    async execute(menuId: string): Promise<Result<void, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("menu"))) {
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

        const triggered = await this.triggerGroupBuild.execute({
            groupKeys: [record.groupId],
            touchedMenuIds: [menuId],
            syncRequestedMenuIds: [menuId]
        });
        if (triggered.isFail()) {
            return Result.fail(triggered.error);
        }
        return Result.ok();
    }
}

export const SyncMenuCopyUseCase = UseCaseAbstraction.createImplementation({
    implementation: SyncMenuCopyUseCaseImpl,
    dependencies: [NavigationMenuPermissions, MenuSettingsRecordRepository, TriggerGroupBuild]
});
