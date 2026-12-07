import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    ListNodeFieldsGateway,
    ListNodeFieldsRepository as RepositoryAbstraction
} from "./abstractions.js";

class ListNodeFieldsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: ListNodeFieldsGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListNodeFieldsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListNodeFieldsRepositoryImpl,
    dependencies: [ListNodeFieldsGateway]
});
