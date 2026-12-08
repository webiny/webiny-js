import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import { ScheduleActionErrorEvent } from "~/features/scheduleActionError/events.js";
import { ScheduleUnpublishActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ScheduleUnpublishActionGateway } from "./abstractions.js";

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
            await this.publishErrorEvent(
                new ScheduleActionErrorEvent({
                    id: params.targetId,
                    namespace: params.namespace,
                    action: "unpublish",
                    error
                })
            );
            return Result.fail(error);
        }
    }

    /**
     * A use case never throws, so whatever a handler throws is logged and ignored: the failed
     * `Result` is returned as it is. This differs from the backend on purpose, see
     * `docs/architecture/decisions/008-admin-failure-events-never-throw.md`.
     */
    private async publishErrorEvent(event: ScheduleActionErrorEvent): Promise<void> {
        try {
            await this.eventPublisher.publish(event);
        } catch (error) {
            console.error(`A handler of "${event.eventType}" threw. The error is ignored.`, error);
        }
    }
}

export const ScheduleUnpublishActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: ScheduleUnpublishActionUseCaseImpl,
    dependencies: [ScheduleUnpublishActionGateway, EventPublisher]
});
