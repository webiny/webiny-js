import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    CheckEmailGateway,
    CheckEmailUseCase as UseCaseAbstraction
} from "./abstractions/index.js";

class CheckEmailUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: CheckEmailGateway.Interface) {}

    async execute(email: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(email.trim()));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const CheckEmailUseCase = UseCaseAbstraction.createImplementation({
    implementation: CheckEmailUseCaseImpl,
    dependencies: [CheckEmailGateway]
});
