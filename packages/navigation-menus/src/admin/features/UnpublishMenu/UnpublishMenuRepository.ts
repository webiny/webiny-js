import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import { UnpublishMenuGateway } from "./abstractions/index.js";
import { UnpublishMenuRepository as RepositoryAbstraction } from "./abstractions/index.js";

class UnpublishMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: UnpublishMenuGateway.Interface) {}

    async execute(menuId: string, token: MenuEditToken): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(menuId, token);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UnpublishMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: UnpublishMenuRepositoryImpl,
    dependencies: [UnpublishMenuGateway]
});
