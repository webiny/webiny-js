import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ChangeMenuSyncModeUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ChangeMenuSyncModeInputSchema } from "./schema.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import { CopyPublish } from "~/api/domain/CopyPublish.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";

class ChangeMenuSyncModeUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<NavigationMenuSettingsRecord, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canEdit("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = ChangeMenuSyncModeInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        const { menuId, syncMode } = parsed.data;
        const intoPublishingMode = CopyPublish.isPublishingMode(syncMode);

        if (intoPublishingMode && !(await this.permissions.canPublish("menu"))) {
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
        if (record.syncMode === syncMode) {
            return Result.ok(record);
        }

        const patch: NavigationMenuSettingsStorageInput = { syncMode };
        if (intoPublishingMode) {
            patch.adoptRequestedAt = new Date().toISOString();
        }
        const updated = await this.settingsRecords.update(menuId, patch);
        if (updated.isFail()) {
            return Result.fail(updated.error);
        }

        if (intoPublishingMode) {
            const triggered = await this.triggerGroupBuild.execute({
                groupKeys: [record.groupId],
                touchedMenuIds: [menuId]
            });
            if (triggered.isFail()) {
                this.logger.error(
                    { error: triggered.error, menuId },
                    "Could not trigger a build after a sync mode change."
                );
            }
        }

        return Result.ok(updated.value);
    }
}

export const ChangeMenuSyncModeUseCase = UseCaseAbstraction.createImplementation({
    implementation: ChangeMenuSyncModeUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuSettingsRecordRepository,
        TriggerGroupBuild,
        Logger
    ]
});
