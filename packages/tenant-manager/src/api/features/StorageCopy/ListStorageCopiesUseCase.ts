import { Result } from "@webiny/feature/api";
import { TooManyStorageCopiesRequestedError } from "~/api/domain/errors.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { ListStorageCopiesUseCase as Abstraction } from "./abstractions.js";
import { StorageCopiesRepository } from "./abstractions.js";

const MAX_TENANTS = 100;

class ListStorageCopiesUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly copies: StorageCopiesRepository.Interface
    ) {}

    public async execute({ tenantIds }: Abstraction.Input): Abstraction.Return {
        const access = await this.tenantAccess.canMoveTenants();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        const uniqueIds = [...new Set(tenantIds)];
        if (uniqueIds.length > MAX_TENANTS) {
            return Result.fail(new TooManyStorageCopiesRequestedError(MAX_TENANTS));
        }
        const copies = await this.copies.listLatest(uniqueIds);
        const now = new Date();
        return copies.map(copies => copies.map(copy => copy.describe(now)));
    }
}

export const ListStorageCopiesUseCase = Abstraction.createImplementation({
    implementation: ListStorageCopiesUseCaseImpl,
    dependencies: [TenantAccess, StorageCopiesRepository]
});
