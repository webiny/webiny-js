import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import { ListNodeFieldsGateway } from "./abstractions/index.js";
import { ListNodeFieldsRepository as RepositoryAbstraction } from "./abstractions/index.js";

/**
 * The list is registered on the API and does not change while the admin runs: the first
 * successful read is kept for the session. A failed read is not kept, so the next call tries again.
 */
class ListNodeFieldsRepositoryImpl implements RepositoryAbstraction.Interface {
    private cached: NodeFieldsData | undefined;
    private pending: RepositoryAbstraction.Return | undefined;

    constructor(private readonly gateway: ListNodeFieldsGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        if (this.cached) {
            return Result.ok(this.cached);
        }

        if (!this.pending) {
            this.pending = this.load();
        }
        const result = await this.pending;
        this.pending = undefined;
        return result;
    }

    private async load(): RepositoryAbstraction.Return {
        let value: NodeFieldsData;
        try {
            value = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cached = value;
        return Result.ok(value);
    }
}

export const ListNodeFieldsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListNodeFieldsRepositoryImpl,
    dependencies: [ListNodeFieldsGateway]
});
