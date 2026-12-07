import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    ListNodeTypesGateway,
    ListNodeTypesRepository as RepositoryAbstraction
} from "./abstractions.js";

class ListNodeTypesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ListNodeTypesGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListNodeTypesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListNodeTypesRepositoryImpl,
    dependencies: [ListNodeTypesGateway]
});
