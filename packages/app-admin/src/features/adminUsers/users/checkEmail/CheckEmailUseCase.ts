import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CheckEmailGateway } from "./abstractions/index.js";
import { CheckEmailUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class CheckEmailUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: CheckEmailGateway.Interface) {}

    async execute(email: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(email.trim()));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CheckEmailUseCase = UseCaseAbstraction.createImplementation({
    implementation: CheckEmailUseCaseImpl,
    dependencies: [CheckEmailGateway]
});
