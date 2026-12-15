import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CheckMenuSlugGateway } from "./abstractions/index.js";
import { CheckMenuSlugRepository as RepositoryAbstraction } from "./abstractions/index.js";

class CheckMenuSlugRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: CheckMenuSlugGateway.Interface) {}

    async execute(slug: string, groupId?: string): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(slug, groupId);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CheckMenuSlugRepository = RepositoryAbstraction.createImplementation({
    implementation: CheckMenuSlugRepositoryImpl,
    dependencies: [CheckMenuSlugGateway]
});
