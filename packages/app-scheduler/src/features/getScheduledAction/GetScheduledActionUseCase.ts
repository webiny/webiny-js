import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ScheduledActionNotFoundError } from "~/domain/errors.js";
import type { IGetScheduledActionGatewayResponse } from "./abstractions.js";
import { GetScheduledActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetScheduledActionGateway } from "./abstractions.js";

/*
 * There is no repository: nothing in the admin caches scheduled actions. So the use case returns
 * the gateway's error as the failed `Result` itself, and turns "nothing scheduled" into
 * `ScheduledActionNotFoundError`.
 */
class GetScheduledActionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: GetScheduledActionGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        let entry: IGetScheduledActionGatewayResponse;
        try {
            entry = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!entry) {
            return Result.fail(new ScheduledActionNotFoundError(params.id));
        }

        return Result.ok(entry);
    }
}

export const GetScheduledActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetScheduledActionUseCaseImpl,
    dependencies: [GetScheduledActionGateway]
});
