import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DeleteMenuGateway } from "./abstractions.js";
import { DeleteMenuRepository as RepositoryAbstraction } from "./abstractions.js";

class DeleteMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: DeleteMenuGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(menuId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        return Result.ok();
    }
}

export const DeleteMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteMenuRepositoryImpl,
    dependencies: [DeleteMenuGateway]
});
