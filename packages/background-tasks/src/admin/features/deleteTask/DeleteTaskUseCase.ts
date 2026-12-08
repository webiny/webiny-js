import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DeleteTaskGateway } from "./abstractions.js";
import { DeleteTaskUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class DeleteTaskUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: DeleteTaskGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(id));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DeleteTaskUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteTaskUseCaseImpl,
    dependencies: [DeleteTaskGateway]
});
