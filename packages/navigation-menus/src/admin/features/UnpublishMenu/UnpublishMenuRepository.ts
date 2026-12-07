import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import {
    UnpublishMenuGateway,
    UnpublishMenuRepository as RepositoryAbstraction
} from "./abstractions.js";

class UnpublishMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: UnpublishMenuGateway.Interface) {}

    async execute(menuId: string, token: MenuEditToken): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(menuId, token));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UnpublishMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: UnpublishMenuRepositoryImpl,
    dependencies: [UnpublishMenuGateway]
});
