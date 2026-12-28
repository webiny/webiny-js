import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListNodeFieldsGateway } from "./abstractions/index.js";
import { ListNodeFieldsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { SharedReads } from "~/shared/SharedReads.js";

class ListNodeFieldsRepositoryImpl implements RepositoryAbstraction.Interface {
    private readonly reads = new SharedReads();

    constructor(private readonly gateway: ListNodeFieldsGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        try {
            const value = await this.reads.once("nodeFields", () => this.gateway.execute());
            return Result.ok(value);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListNodeFieldsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListNodeFieldsRepositoryImpl,
    dependencies: [ListNodeFieldsGateway]
});
