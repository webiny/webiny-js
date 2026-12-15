import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DescribeNodeTypeGateway } from "./abstractions/index.js";
import { DescribeNodeTypeRepository as RepositoryAbstraction } from "./abstractions/index.js";

/**
 * Registered in the editor's child container (`MenuEditorPresenterFeature`), so a description is
 * read once per `type` and input for one editor visit. A failed read is not kept, so the next call
 * tries again; concurrent calls with the same key share one read.
 */
class DescribeNodeTypeRepositoryImpl implements RepositoryAbstraction.Interface {
    private readonly cached = new Map<string, unknown>();
    private readonly pending = new Map<string, RepositoryAbstraction.Return>();

    constructor(private readonly gateway: DescribeNodeTypeGateway.Interface) {}

    async execute(type: string, input?: Record<string, unknown>): RepositoryAbstraction.Return {
        const key = `${type}:${JSON.stringify(input ?? null)}`;
        if (this.cached.has(key)) {
            return Result.ok(this.cached.get(key));
        }

        let pending = this.pending.get(key);
        if (!pending) {
            pending = this.load(key, type, input);
            this.pending.set(key, pending);
        }
        const result = await pending;
        this.pending.delete(key);
        return result;
    }

    private async load(
        key: string,
        type: string,
        input: Record<string, unknown> | undefined
    ): RepositoryAbstraction.Return {
        let value: unknown;
        try {
            value = await this.gateway.execute(type, input);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cached.set(key, value);
        return Result.ok(value);
    }
}

export const DescribeNodeTypeRepository = RepositoryAbstraction.createImplementation({
    implementation: DescribeNodeTypeRepositoryImpl,
    dependencies: [DescribeNodeTypeGateway]
});
