import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import { PublishPageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PublishPageRepository } from "./abstractions.js";
import { PagePublishErrorEvent } from "./events.js";
import { Page } from "~/domain/Page/Page.js";

class PublishPageUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private repository: PublishPageRepository.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const result = await this.repository.execute(Page.create({ id: params.id }));

        if (result.isFail()) {
            await this.publishErrorEvent(
                new PagePublishErrorEvent({ id: params.id, error: result.error })
            );
        }

        return result;
    }

    /**
     * A use case never throws, so whatever a handler throws is logged and ignored: the failed
     * `Result` is returned as it is. This differs from the backend on purpose, see
     * `docs/architecture/decisions/008-admin-failure-events-never-throw.md`.
     */
    private async publishErrorEvent(event: PagePublishErrorEvent): Promise<void> {
        try {
            await this.eventPublisher.publish(event);
        } catch (error) {
            console.error(`A handler of "${event.eventType}" threw. The error is ignored.`, error);
        }
    }
}

export const PublishPageUseCase = UseCaseAbstraction.createImplementation({
    implementation: PublishPageUseCaseImpl,
    dependencies: [PublishPageRepository, EventPublisher]
});
