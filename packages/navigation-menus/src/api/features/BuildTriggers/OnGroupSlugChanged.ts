import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NavigationMenuGroupAfterSlugChangeEventHandler } from "~/api/features/ChangeMenuSlug/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";

class OnGroupSlugChangedImpl implements NavigationMenuGroupAfterSlugChangeEventHandler.Interface {
    public constructor(
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async handle(
        event: NavigationMenuGroupAfterSlugChangeEventHandler.Event
    ): Promise<void> {
        const { groupId } = event.payload;

        const triggered = await this.triggerGroupBuild.execute({ groupKeys: [groupId] });
        if (triggered.isFail()) {
            this.logger.error(
                { error: triggered.error, groupId },
                "Could not trigger a build after a group slug changed."
            );
        }
    }
}

export const OnGroupSlugChanged =
    NavigationMenuGroupAfterSlugChangeEventHandler.createImplementation({
        implementation: OnGroupSlugChangedImpl,
        dependencies: [TriggerGroupBuild, Logger]
    });
