import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SelfHostedAuthGateway } from "~/admin/gateways/SelfHostedAuthGateway.js";
import { ResetPasswordUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing is cached, so the use case returns the gateway's error as the failed
 * `Result` itself.
 */
class ResetPasswordUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: SelfHostedAuthGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            await this.gateway.resetPassword(params);
            return Result.ok();
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ResetPasswordUseCase = UseCaseAbstraction.createImplementation({
    implementation: ResetPasswordUseCaseImpl,
    dependencies: [SelfHostedAuthGateway]
});
