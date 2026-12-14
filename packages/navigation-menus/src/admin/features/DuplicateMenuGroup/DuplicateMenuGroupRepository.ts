import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { DuplicateMenuGroupInput } from "./abstractions.js";
import { DuplicateMenuGroupGateway } from "./abstractions.js";
import { DuplicateMenuGroupRepository as RepositoryAbstraction } from "./abstractions.js";

class DuplicateMenuGroupRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: DuplicateMenuGroupGateway.Interface) {}

    async execute(input: DuplicateMenuGroupInput): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(input);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DuplicateMenuGroupRepository = RepositoryAbstraction.createImplementation({
    implementation: DuplicateMenuGroupRepositoryImpl,
    dependencies: [DuplicateMenuGroupGateway]
});
