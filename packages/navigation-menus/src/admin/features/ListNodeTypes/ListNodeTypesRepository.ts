import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListNodeTypesGateway } from "./abstractions/index.js";
import { ListNodeTypesRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { SharedReads } from "~/shared/SharedReads.js";

class ListNodeTypesRepositoryImpl implements RepositoryAbstraction.Interface {
    private readonly reads = new SharedReads();

    constructor(private readonly gateway: ListNodeTypesGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        try {
            const value = await this.reads.once("nodeTypes", () => this.gateway.execute());
            return Result.ok(value);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListNodeTypesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListNodeTypesRepositoryImpl,
    dependencies: [ListNodeTypesGateway]
});
