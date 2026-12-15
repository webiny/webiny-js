import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NavigationMenuRevisionAfterDeleteEventHandler } from "~/api/features/DeleteMenuRevision/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GetMenuSettingsRecordBySystemUseCase } from "~/api/features/GetMenuSettingsRecordBySystem/abstractions.js";

class OnMenuRevisionDeletedImpl implements NavigationMenuRevisionAfterDeleteEventHandler.Interface {
    public constructor(
        private readonly getSettingsRecord: GetMenuSettingsRecordBySystemUseCase.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async handle(event: NavigationMenuRevisionAfterDeleteEventHandler.Event): Promise<void> {
        const { menuId } = event.payload;

        const record = await this.getSettingsRecord.execute({ menuId });
        if (record.isFail()) {
            this.logger.error(
                { error: record.error, menuId },
                "Could not read the settings record of a menu whose revision was deleted."
            );
            return;
        }
        if (!record.value || !record.value.source) {
            return;
        }

        const isManual = record.value.syncMode === "manual";
        const request: TriggerGroupBuild.Input = {
            groupKeys: [record.value.groupId],
            touchedMenuIds: [menuId]
        };
        if (isManual) {
            request.syncSuggestedMenuIds = [menuId];
        } else {
            request.syncRequestedMenuIds = [menuId];
        }
        const triggered = await this.triggerGroupBuild.execute(request);
        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error, menuId },
                "Could not trigger a build after a revision of a copy was deleted."
            );
        }
    }
}

export const OnMenuRevisionDeleted =
    NavigationMenuRevisionAfterDeleteEventHandler.createImplementation({
        implementation: OnMenuRevisionDeletedImpl,
        dependencies: [GetMenuSettingsRecordBySystemUseCase, TriggerGroupBuild, Logger]
    });
