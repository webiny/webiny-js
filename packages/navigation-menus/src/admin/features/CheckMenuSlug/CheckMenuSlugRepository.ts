import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    CheckMenuSlugGateway,
    CheckMenuSlugRepository as RepositoryAbstraction
} from "./abstractions.js";

class CheckMenuSlugRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: CheckMenuSlugGateway.Interface) {}

    async execute(slug: string, groupId?: string): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(slug, groupId));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CheckMenuSlugRepository = RepositoryAbstraction.createImplementation({
    implementation: CheckMenuSlugRepositoryImpl,
    dependencies: [CheckMenuSlugGateway]
});
