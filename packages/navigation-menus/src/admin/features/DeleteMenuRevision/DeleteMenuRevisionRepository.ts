import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    DeleteMenuRevisionGateway,
    DeleteMenuRevisionRepository as RepositoryAbstraction
} from "./abstractions.js";

class DeleteMenuRevisionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: DeleteMenuRevisionGateway.Interface) {}

    async execute(revisionId: string): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(revisionId));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DeleteMenuRevisionRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteMenuRevisionRepositoryImpl,
    dependencies: [DeleteMenuRevisionGateway]
});
