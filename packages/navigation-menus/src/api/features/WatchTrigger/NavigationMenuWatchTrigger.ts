import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NavigationMenuWatchTrigger as WatchTriggerAbstraction } from "@webiny/api-core/features/navigationMenus/index.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";

class NavigationMenuWatchTriggerImpl implements WatchTriggerAbstraction.Interface {
    public constructor(
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly syncStates: SyncStateRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async execute(watchIds: string[]): Promise<void> {
        try {
            if (watchIds.length === 0) {
                return;
            }

            const [recordsResult, statesResult] = await Promise.all([
                this.settingsRecords.listByWatchIds(watchIds),
                this.syncStates.listByWatchIds(watchIds)
            ]);
            if (recordsResult.isFail()) {
                this.logger.error(
                    { error: recordsResult.error },
                    "Could not list the menus that watch the changed targets."
                );
                return;
            }
            if (statesResult.isFail()) {
                this.logger.error(
                    { error: statesResult.error },
                    "Could not list the sync states that watch the changed targets."
                );
                return;
            }

            const groupIds = new Set<string>();
            const knownMenuIds = new Set<string>();
            for (const record of recordsResult.value) {
                knownMenuIds.add(record.menuId);
                groupIds.add(record.groupId);
            }

            const unknownMenuIds = statesResult.value
                .map(state => state.menuId)
                .filter(menuId => !knownMenuIds.has(menuId));
            const unknownResult = await this.settingsRecords.getMany(unknownMenuIds);
            if (unknownResult.isFail()) {
                this.logger.error(
                    { error: unknownResult.error },
                    "Could not find the groups of the menus whose sync state watches the changed targets."
                );
                return;
            }
            for (const record of unknownResult.value) {
                groupIds.add(record.groupId);
            }

            if (groupIds.size === 0) {
                return;
            }
            const triggered = await this.triggerGroupBuild.execute({
                groupKeys: Array.from(groupIds)
            });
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
    dependencies: [MenuSettingsRecordRepository, SyncStateRepository, TriggerGroupBuild, Logger]
});
