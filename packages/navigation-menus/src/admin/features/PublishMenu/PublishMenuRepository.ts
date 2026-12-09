import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import {
    PublishMenuGateway,
    PublishMenuRepository as RepositoryAbstraction
} from "./abstractions.js";

class PublishMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: PublishMenuGateway.Interface) {}

    async execute(revisionId: string, token: MenuEditToken): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(revisionId, token));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const PublishMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: PublishMenuRepositoryImpl,
    dependencies: [PublishMenuGateway]
});
