import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NavigationSettingsAfterUpdateEventHandler } from "~/api/features/UpdateNavigationSettings/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { REBUILD_ALL_GROUP_KEY } from "~/api/domain/constants.js";

class OnSettingsUpdatedImpl implements NavigationSettingsAfterUpdateEventHandler.Interface {
    public constructor(
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async handle(_event: NavigationSettingsAfterUpdateEventHandler.Event): Promise<void> {
        const triggered = await this.triggerGroupBuild.execute({
            groupKeys: [REBUILD_ALL_GROUP_KEY]
        });
        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error },
                "Could not trigger a rebuild of all menus after the settings changed."
            );
        }
    }
}

export const OnSettingsUpdated = NavigationSettingsAfterUpdateEventHandler.createImplementation({
    implementation: OnSettingsUpdatedImpl,
    dependencies: [TriggerGroupBuild, Logger]
});
