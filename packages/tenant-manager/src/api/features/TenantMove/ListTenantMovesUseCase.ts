import { Result } from "@webiny/feature/api";
import { TooManyTenantMovesRequestedError } from "~/api/domain/errors.js";
import { MAX_TENANTS_PER_MOVES_REQUEST } from "~/shared/constants.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { ListTenantMovesUseCase as Abstraction } from "./abstractions.js";
import { TenantMovesRepository } from "./abstractions.js";

class ListTenantMovesUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly moves: TenantMovesRepository.Interface
    ) {}

    public async execute({ tenantIds }: Abstraction.Input): Abstraction.Return {
        const access = await this.tenantAccess.canMoveTenants();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        const uniqueIds = [...new Set(tenantIds)];
        if (uniqueIds.length > MAX_TENANTS_PER_MOVES_REQUEST) {
            return Result.fail(new TooManyTenantMovesRequestedError(MAX_TENANTS_PER_MOVES_REQUEST));
        }
        const moves = await this.moves.listLatest(uniqueIds);
        const now = new Date();
        return moves.map(moves => moves.map(move => move.describe(now)));
    }
}

export const ListTenantMovesUseCase = Abstraction.createImplementation({
    implementation: ListTenantMovesUseCaseImpl,
    dependencies: [TenantAccess, TenantMovesRepository]
});
