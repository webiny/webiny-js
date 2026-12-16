import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NavigationMenuAfterPublishEventHandler } from "~/api/features/PublishMenu/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GetMenuSettingsRecordBySystemUseCase } from "~/api/features/GetMenuSettingsRecordBySystem/abstractions.js";

class OnMenuPublishedImpl implements NavigationMenuAfterPublishEventHandler.Interface {
    public constructor(
        private readonly getSettingsRecord: GetMenuSettingsRecordBySystemUseCase.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async handle(event: NavigationMenuAfterPublishEventHandler.Event): Promise<void> {
        const { menu, origin } = event.payload;
        if (origin === "system") {
            return;
        }

        const record = await this.getSettingsRecord.execute({ menuId: menu.menuId });
        if (record.isFail()) {
            this.logger.error(
                { error: record.error, menuId: menu.menuId },
                "Could not read the settings record of a published menu."
            );
            return;
        }
        if (!record.value) {
            this.logger.error(
                { menuId: menu.menuId },
                "A published menu has no settings record; no build was triggered."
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
                "Could not trigger a build after a menu was published."
            );
        }
    }
}

export const OnMenuPublished = NavigationMenuAfterPublishEventHandler.createImplementation({
    implementation: OnMenuPublishedImpl,
    dependencies: [GetMenuSettingsRecordBySystemUseCase, TriggerGroupBuild, Logger]
});
