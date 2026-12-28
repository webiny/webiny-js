import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RetryMenuGroupDuplicateGateway } from "./abstractions/index.js";
import { RetryMenuGroupDuplicateRepository as RepositoryAbstraction } from "./abstractions/index.js";

class RetryMenuGroupDuplicateRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: RetryMenuGroupDuplicateGateway.Interface) {}

    async execute(groupId: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(groupId);
            return Result.ok();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const RetryMenuGroupDuplicateRepository = RepositoryAbstraction.createImplementation({
    implementation: RetryMenuGroupDuplicateRepositoryImpl,
    dependencies: [RetryMenuGroupDuplicateGateway]
});
