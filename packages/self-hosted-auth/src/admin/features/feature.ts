import { createFeature } from "@webiny/feature/admin";
import { SignInUseCase } from "./signIn/SignInUseCase.js";
import { RequestResetCodeUseCase } from "./requestResetCode/RequestResetCodeUseCase.js";
import { ResetPasswordUseCase } from "./resetPassword/ResetPasswordUseCase.js";
import { SignInUseCase as SignInAbstraction } from "./signIn/abstractions.js";
import { RequestResetCodeUseCase as RequestResetCodeAbstraction } from "./requestResetCode/abstractions.js";
import { ResetPasswordUseCase as ResetPasswordAbstraction } from "./resetPassword/abstractions.js";

/**
 * The login screen's use cases. They use `SelfHostedAuthGateway`, which
 * `SelfHostedAuthGatewayFeature` registers with the API's URL.
 */
export const SelfHostedAuthUseCasesFeature = createFeature({
    name: "SelfHostedAuth/UseCases",
    register(container) {
        container.register(SignInUseCase);
        container.register(RequestResetCodeUseCase);
        container.register(ResetPasswordUseCase);
    },
    resolve(container) {
        return {
            signIn: container.resolve(SignInAbstraction),
            requestResetCode: container.resolve(RequestResetCodeAbstraction),
            resetPassword: container.resolve(ResetPasswordAbstraction)
        };
    }
});
