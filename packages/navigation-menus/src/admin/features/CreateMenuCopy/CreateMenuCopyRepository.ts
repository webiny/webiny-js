import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { CreateMenuCopyInput } from "./abstractions/index.js";
import { CreateMenuCopyGateway } from "./abstractions/index.js";
import { CreateMenuCopyRepository as RepositoryAbstraction } from "./abstractions/index.js";

class CreateMenuCopyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: CreateMenuCopyGateway.Interface) {}

    async execute(input: CreateMenuCopyInput): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(input);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CreateMenuCopyRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateMenuCopyRepositoryImpl,
    dependencies: [CreateMenuCopyGateway]
});
