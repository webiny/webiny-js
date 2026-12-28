import { Result } from "@webiny/feature/api";
import { UserTenants } from "~/domain/users/UserTenants.js";
import { TenantMovePreparation } from "~/features/tenancy/TenantMovePreparation/index.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import { AdminUsersRepository } from "~/features/users/shared/abstractions.js";
import type { Tenant } from "~/types/tenancy.js";
import { UserTenantsRepository } from "./abstractions.js";

const USERS_PER_PART = 200;
const CONCURRENT_USERS = 5;

/*
 * A user from before root's map is added to it when they're looked up, on the storages that weren't
 * asked for them yet. The storage a tenant moves to can have been asked already.
 */
class AddMovingTenantsUsersImpl implements TenantMovePreparation.Interface {
    public readonly id = "users";

    /*
     * The sorted user ids of the tenants being prepared, kept until the last part: a tenant can have
     * thousands, and they can only be listed at once. A user created meanwhile is in the map already.
     */
    private readonly userIds = new Map<string, string[]>();

    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly userTenants: UserTenantsRepository.Interface
    ) {}

    public async prepare({
        tenant,
        after
    }: TenantMovePreparation.Params): TenantMovePreparation.Return {
        const users = await this.getUserIds(tenant, after);
        if (users.isFail()) {
            return Result.fail(users.error);
        }
        const remaining = users.value.filter(id => after === null || id > after);
        const part = remaining.slice(0, USERS_PER_PART);
        const isLast = remaining.length <= USERS_PER_PART;
        const added = await this.addAll(part, tenant.id);
        if (added.isFail() || isLast) {
            this.userIds.delete(tenant.id);
        }
        return added.map(() => ({ next: isLast ? null : part[part.length - 1] }));
    }

    private async getUserIds(tenant: Tenant, after: string | null) {
        const kept = this.userIds.get(tenant.id);
        if (kept && after !== null) {
            return Result.ok(kept);
        }
        const listed = await this.listUserIds(tenant);
        if (listed.isOk()) {
            this.userIds.set(tenant.id, listed.value);
        }
        return listed;
    }

    private listUserIds(tenant: Tenant) {
        return this.tenantScopes.withTenant(
            tenant,
            async scope => {
                const users = await scope.resolve(AdminUsersRepository).list({});
                return users.map(users => users.map(user => user.id).sort());
            },
            { allowDisabled: true }
        );
    }

    private async addAll(
        userIds: string[],
        tenantId: string
    ): Promise<Result<void, UserTenantsRepository.Error>> {
        for (let start = 0; start < userIds.length; start += CONCURRENT_USERS) {
            const batch = userIds.slice(start, start + CONCURRENT_USERS);
            const added = await Promise.all(batch.map(userId => this.add(userId, tenantId)));
            const failed = added.find(result => result.isFail());
            if (failed) {
                return failed;
            }
        }
        return Result.ok();
    }

    private add(userId: string, tenantId: string) {
        // Writes only where the map has nothing, so what it knows doesn't have to be read first.
        const known = UserTenants.none();
        return this.userTenants.addFound({ userId, tenantIds: [tenantId], known });
    }
}

export const AddMovingTenantsUsers = TenantMovePreparation.createImplementation({
    implementation: AddMovingTenantsUsersImpl,
    dependencies: [TenantScopes, UserTenantsRepository]
});
