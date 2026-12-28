import { Result } from "@webiny/feature/api";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { SystemPublishMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PublishMenuRepository } from "~/api/features/PublishMenu/abstractions/index.js";
import { NavigationMenuAfterPublishEvent } from "~/api/features/PublishMenu/events.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";

class SystemPublishMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly repository: PublishMenuRepository.Interface,
        private readonly eventPublisher: EventPublisher.Interface
    ) {}

    async execute(revisionId: string): Promise<Result<NavigationMenu, UseCaseAbstraction.Error>> {
        const storedResult = await this.repository.execute({ revisionId });
        if (storedResult.isFail()) {
            return Result.fail(storedResult.error);
        }
        const menuResult = StoredMenuReader.toMenu(storedResult.value);
        if (menuResult.isFail()) {
            return Result.fail(menuResult.error);
        }
        const menu = menuResult.value;

        await this.eventPublisher.publish(
            new NavigationMenuAfterPublishEvent({ menu, origin: "system", isRollback: false })
        );

        return Result.ok(menu);
    }
}

export const SystemPublishMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: SystemPublishMenuUseCaseImpl,
    dependencies: [PublishMenuRepository, EventPublisher]
});
