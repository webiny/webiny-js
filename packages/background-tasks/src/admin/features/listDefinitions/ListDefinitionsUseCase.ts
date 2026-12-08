import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListDefinitionsGateway } from "./abstractions.js";
import { ListDefinitionsUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class ListDefinitionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ListDefinitionsGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListDefinitionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListDefinitionsUseCaseImpl,
    dependencies: [ListDefinitionsGateway]
});
