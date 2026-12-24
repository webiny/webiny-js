import { Result } from "@webiny/feature/api";
import { RebuildMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";

class RebuildMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<void, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const recordResult = await this.settingsRecords.get(input.menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        if (!recordResult.value) {
            return Result.fail(new NavigationMenuNotFoundError(input.menuId));
        }

        const triggered = await this.triggerGroupBuild.execute({
            groupKeys: [recordResult.value.groupId]
        });
        if (triggered.isFail()) {
            return Result.fail(triggered.error);
        }

        return Result.ok();
    }
}

export const RebuildMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: RebuildMenuUseCaseImpl,
    dependencies: [NavigationMenuPermissions, MenuSettingsRecordRepository, TriggerGroupBuild]
});
