import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SelfHostedAuthGateway } from "~/admin/gateways/SelfHostedAuthGateway.js";
import { RequestResetCodeUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing is cached, so the use case returns the gateway's error as the failed
 * `Result` itself.
 */
class RequestResetCodeUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: SelfHostedAuthGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            await this.gateway.requestResetCode(params);
            return Result.ok();
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const RequestResetCodeUseCase = UseCaseAbstraction.createImplementation({
    implementation: RequestResetCodeUseCaseImpl,
    dependencies: [SelfHostedAuthGateway]
});
