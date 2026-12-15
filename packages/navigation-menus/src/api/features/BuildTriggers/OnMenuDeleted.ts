import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NavigationMenuAfterDeleteEventHandler } from "~/api/features/DeleteMenu/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";

class OnMenuDeletedImpl implements NavigationMenuAfterDeleteEventHandler.Interface {
    public constructor(
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async handle(event: NavigationMenuAfterDeleteEventHandler.Event): Promise<void> {
        const { menuId, groupId } = event.payload;

        const triggered = await this.triggerGroupBuild.execute({
            groupKeys: [groupId],
            deletedMenuIds: { [menuId]: new Date().toISOString() }
        });
        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error, menuId, groupId },
                "Could not trigger a build after a menu was deleted."
            );
        }
    }
}

export const OnMenuDeleted = NavigationMenuAfterDeleteEventHandler.createImplementation({
    implementation: OnMenuDeletedImpl,
    dependencies: [TriggerGroupBuild, Logger]
});
