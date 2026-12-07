import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { EventPublisher, publishEventSafely } from "@webiny/app/features/eventPublisher/index.js";
import { ScheduledActionAfterScheduleFailedEvent } from "~/features/scheduledActionAfterScheduleFailed/events.js";
import {
    ScheduleUnpublishActionUseCase as UseCaseAbstraction,
    ScheduleUnpublishActionGateway
} from "./abstractions.js";

/*
 * There is no repository: nothing in the admin caches scheduled actions. So the use case returns
 * the gateway's error as the failed `Result` itself.
 */
class ScheduleUnpublishActionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private gateway: ScheduleUnpublishActionGateway.Interface,
        private eventPublisher: EventPublisher.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const { item } = await this.gateway.execute(params);
            return Result.ok(item);
        } catch (gatewayError) {
            const error = DomainError.from(gatewayError);
            // A handler that throws is logged; the failed `Result` is returned as it is.
            await publishEventSafely(
                this.eventPublisher,
                new ScheduledActionAfterScheduleFailedEvent({
                    id: params.targetId,
                    namespace: params.namespace,
                    action: "unpublish",
                    error
                })
            );
            return Result.fail(error);
        }
    }
}

export const ScheduleUnpublishActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: ScheduleUnpublishActionUseCaseImpl,
    dependencies: [ScheduleUnpublishActionGateway, EventPublisher]
});
