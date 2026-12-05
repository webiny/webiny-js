import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { InvalidCredentialsError } from "~/admin/domain/errors.js";
import { SelfHostedAuthGateway } from "~/admin/gateways/SelfHostedAuthGateway.js";
import { SignInUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing is cached. The use case returns the gateway's error as the failed `Result`
 * itself, and an answer with no token as invalid credentials.
 */
class SignInUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: SelfHostedAuthGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const issued = await this.gateway.signIn(params);
            if (!issued?.token) {
                return Result.fail(new InvalidCredentialsError("Invalid email or password."));
            }
            return Result.ok(issued);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const SignInUseCase = UseCaseAbstraction.createImplementation({
    implementation: SignInUseCaseImpl,
    dependencies: [SelfHostedAuthGateway]
});
