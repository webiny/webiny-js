import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ScheduleUnpublishActionUseCase as UseCaseAbstraction,
    ScheduleUnpublishActionGateway
} from "./abstractions.js";

/*
 * There is no repository: nothing in the admin caches scheduled actions. So the use case returns
 * the gateway's error as the failed `Result` itself.
 */
class ScheduleUnpublishActionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ScheduleUnpublishActionGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const { item } = await this.gateway.execute(params);
            return Result.ok(item);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ScheduleUnpublishActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: ScheduleUnpublishActionUseCaseImpl,
    dependencies: [ScheduleUnpublishActionGateway]
});
