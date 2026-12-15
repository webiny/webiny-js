import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DeleteMenuRevisionGateway } from "./abstractions/index.js";
import { DeleteMenuRevisionRepository as RepositoryAbstraction } from "./abstractions/index.js";

class DeleteMenuRevisionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: DeleteMenuRevisionGateway.Interface) {}

    async execute(revisionId: string): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(revisionId);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DeleteMenuRevisionRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteMenuRevisionRepositoryImpl,
    dependencies: [DeleteMenuRevisionGateway]
});
