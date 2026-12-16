import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { ListNodeTypesGateway } from "./abstractions/index.js";
import { ListNodeTypesRepository as RepositoryAbstraction } from "./abstractions/index.js";

/**
 * The list is registered on the API and does not change while the admin runs: the first
 * successful read is kept for the session. A failed read is not kept, so the next call tries again.
 */
class ListNodeTypesRepositoryImpl implements RepositoryAbstraction.Interface {
    private cached: NodeTypeInfo[] | undefined;
    private pending: RepositoryAbstraction.Return | undefined;

    constructor(private readonly gateway: ListNodeTypesGateway.Interface) {}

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
        let value: NodeTypeInfo[];
        try {
            value = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cached = value;
        return Result.ok(value);
    }
}

export const ListNodeTypesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListNodeTypesRepositoryImpl,
    dependencies: [ListNodeTypesGateway]
});
