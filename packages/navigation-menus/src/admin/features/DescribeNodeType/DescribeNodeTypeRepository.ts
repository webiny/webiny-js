import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DescribeNodeTypeGateway } from "./abstractions/index.js";
import { DescribeNodeTypeRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { SharedReads } from "~/shared/SharedReads.js";

class DescribeNodeTypeRepositoryImpl implements RepositoryAbstraction.Interface {
    private readonly reads = new SharedReads();

    constructor(private readonly gateway: DescribeNodeTypeGateway.Interface) {}

    async execute(type: string, input?: Record<string, unknown>): RepositoryAbstraction.Return {
        const key = `${type}:${JSON.stringify(input ?? null)}`;
        try {
            const value = await this.reads.once(key, () => this.gateway.execute(type, input));
            return Result.ok(value);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DescribeNodeTypeRepository = RepositoryAbstraction.createImplementation({
    implementation: DescribeNodeTypeRepositoryImpl,
    dependencies: [DescribeNodeTypeGateway]
});
