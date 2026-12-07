import { EventPublisher, publishEventSafely } from "@webiny/app/features/eventPublisher/index.js";
import { PublishPageUseCase as UseCaseAbstraction, PublishPageRepository } from "./abstractions.js";
import { PageAfterPublishFailedEvent } from "./events.js";
import { Page } from "~/domain/Page/Page.js";

class PublishPageUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private repository: PublishPageRepository.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const result = await this.repository.execute(Page.create({ id: params.id }));

        if (result.isFail()) {
            // A handler that throws is logged; the failed `Result` is returned as it is.
            await publishEventSafely(
                this.eventPublisher,
                new PageAfterPublishFailedEvent({ id: params.id, error: result.error })
            );
        }

        return result;
    }
}

export const PublishPageUseCase = UseCaseAbstraction.createImplementation({
    implementation: PublishPageUseCaseImpl,
    dependencies: [PublishPageRepository, EventPublisher]
});
