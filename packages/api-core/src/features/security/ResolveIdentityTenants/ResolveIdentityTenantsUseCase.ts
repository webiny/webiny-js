import { createImplementation } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { ResolveIdentityTenantsUseCase as Abstraction } from "./abstractions.js";
import { Logger } from "~/features/logger/index.js";
import { GetTenantByIdUseCase } from "~/features/tenancy/GetTenantById/index.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/abstractions.js";
import { UserRecordsReader } from "~/features/users/FindUserRecords/index.js";
import { UserTenantsRepository } from "~/features/users/UserTenants/index.js";
import { UserStorageError } from "~/features/users/shared/errors.js";
import type { Tenant } from "~/types/tenancy.js";

class ResolveIdentityTenantsUseCaseImpl implements Abstraction.Interface {
    constructor(
        private userTenants: UserTenantsRepository.Interface,
        private recordsReader: UserRecordsReader.Interface,
        private storages: TenantStorages.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async execute(identityId: string): Abstraction.Return {
        const tenantIds = await this.findTenantIds(identityId);
        if (tenantIds.isFail()) {
            return Result.fail(tenantIds.error);
        }

        let tenants: Array<Tenant | null>;
        try {
            tenants = await Promise.all(tenantIds.value.map(id => this.loadTenant(id)));
        } catch (error) {
            return Result.fail(new UserStorageError(error as Error));
        }

        const identityTenants = tenants
            // Disabled tenants can't be logged into, and uninstalled tenants have no users yet.
            .filter((tenant): tenant is Tenant => {
                return !!tenant && tenant.isInstalled && tenant.status !== "disabled";
            })
            .map(tenant => ({ id: tenant.id, name: tenant.name }))
            .sort((a, b) => a.name.localeCompare(b.name));

        return Result.ok(identityTenants);
    }

    /*
     * From root's map. A storage that wasn't asked for the user yet, because the user is from before the
     * map or because the storage was down, is asked first, which adds the user's tenants on it.
     */
    private async findTenantIds(identityId: string): Promise<Result<string[], UserStorageError>> {
        const known = await this.userTenants.get(identityId);
        if (known.isFail()) {
            return Result.fail(known.error);
        }
        const storageIds = this.storages.list().map(storage => storage.id);
        if (known.value.isCompleteOn(storageIds)) {
            return Result.ok(known.value.tenantIds);
        }

        const records = await this.recordsReader.readRemaining(identityId, known.value);
        if (records.isFail()) {
            return Result.fail(records.error);
        }
        const { answers, errors, failures } = records.value;
        const users = answers.flat();
        const { tenantIds } = known.value.including(users.map(user => user.tenant));
        if (errors.length > 0) {
            this.logger.warn({ errors }, "Could not look up a user in every tenant.");
        }
        // A storage that is down doesn't keep the user out of their tenants on the others.
        const [failure] = failures.values();
        if (failure && tenantIds.length === 0) {
            return Result.fail(new UserStorageError(failure));
        }
        return Result.ok(tenantIds);
    }

    private async loadTenant(id: string): Promise<Tenant | null> {
        const result = await this.getTenantById.execute(id);
        if (result.isOk()) {
            return result.value;
        }

        // A record left behind by a deleted tenant.
        if (result.error.type === "NOT_FOUND") {
            return null;
        }

        throw result.error.cause;
    }
}

export const ResolveIdentityTenantsUseCase = createImplementation({
    abstraction: Abstraction,
    implementation: ResolveIdentityTenantsUseCaseImpl,
    dependencies: [
        UserTenantsRepository,
        UserRecordsReader,
        TenantStorages,
        GetTenantByIdUseCase,
        Logger
    ]
});
