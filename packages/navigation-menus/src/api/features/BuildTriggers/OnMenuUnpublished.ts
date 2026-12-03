import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NavigationMenuAfterUnpublishEventHandler } from "~/api/features/UnpublishMenu/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";

class OnMenuUnpublishedImpl implements NavigationMenuAfterUnpublishEventHandler.Interface {
    public constructor(
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async handle(event: NavigationMenuAfterUnpublishEventHandler.Event): Promise<void> {
        const { menu } = event.payload;

        const record = await this.settingsRecords.get(menu.menuId);
        if (record.isFail()) {
            this.logger.error(
                { error: record.error, menuId: menu.menuId },
                "Could not read the settings record of an unpublished menu."
            );
            return;
        }
        if (!record.value) {
            this.logger.error(
                { menuId: menu.menuId },
                "An unpublished menu has no settings record; no build was triggered."
            );
            return;
        }

        const triggered = await this.triggerGroupBuild.execute({
            groupKeys: [record.value.groupId],
            touchedMenuIds: [menu.menuId]
        });
        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error, menuId: menu.menuId },
                "Could not trigger a build after a menu was unpublished."
            );
        }
    }
}

export const OnMenuUnpublished = NavigationMenuAfterUnpublishEventHandler.createImplementation({
    implementation: OnMenuUnpublishedImpl,
    dependencies: [MenuSettingsRecordRepository, TriggerGroupBuild, Logger]
});
