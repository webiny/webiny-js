import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NavigationMenuWatchTrigger as WatchTriggerAbstraction } from "~/api/contracts/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { WatchRecordRepository } from "~/api/features/WatchRecords/abstractions.js";

class NavigationMenuWatchTriggerImpl implements WatchTriggerAbstraction.Interface {
    public constructor(
        private readonly watchRecords: WatchRecordRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async execute(watchIds: string[]): Promise<void> {
        try {
            const groupKeysResult = await this.watchRecords.listGroupKeys(watchIds);
            if (groupKeysResult.isFail()) {
                this.logger.error(
                    { error: groupKeysResult.error },
                    "Could not list the menu groups that watch the changed targets."
                );
                return;
            }
            const groupKeys = groupKeysResult.value;
            if (groupKeys.length === 0) {
                return;
            }

            const triggered = await this.triggerGroupBuild.execute({ groupKeys });
            if (triggered.isFail()) {
                this.logger.error(
                    { error: triggered.error },
                    "Could not trigger builds for the menus that watch the changed targets."
                );
            }
        } catch (error) {
            this.logger.error({ error }, "Could not rebuild the menus that watch changed targets.");
        }
    }
}

export const NavigationMenuWatchTrigger = WatchTriggerAbstraction.createImplementation({
    implementation: NavigationMenuWatchTriggerImpl,
    dependencies: [WatchRecordRepository, TriggerGroupBuild, Logger]
});
