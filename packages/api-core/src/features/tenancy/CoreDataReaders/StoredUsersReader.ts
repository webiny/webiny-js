import { USERS } from "~/domain/tenancy/coreDataKinds.js";
import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { AdminUsersStorageOperations } from "~/features/users/shared/storageAbstractions.js";
import { ScopeTenant } from "~/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "~/features/tenancy/TenantCopy/index.js";
import type { AdminUser } from "~/types/users.js";

class StoredUsersReaderImpl implements TenantDataReader.Interface<AdminUser> {
    public readonly kind = USERS;

    /* Kept until the last page: a tenant can have thousands, and they can only be listed at once. */
    private users: TenantDataRecord<AdminUser>[] | null = null;

    public constructor(
        private readonly storageOperations: AdminUsersStorageOperations.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read(params: TenantDataReader.Params): Promise<TenantDataReader.Page<AdminUser>> {
        if (params.after === null || this.users === null) {
            this.users = await this.listUsers();
        }
        const page = TenantDataPage.ofList(this.users, params);
        if (page.next === null) {
            this.users = null;
        }
        return page;
    }

    public async find({
        keys
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<AdminUser>[]> {
        const tenant = this.scopeTenant.getId();
        const found = await Promise.all(
            keys.map(id => this.storageOperations.getUser({ where: { id, tenant } }))
        );
        return found
            .filter(item => item !== null)
            .map(item => TenantDataRecord.single(this.kind, item.id, item));
    }

    private async listUsers(): Promise<TenantDataRecord<AdminUser>[]> {
        const users = await this.storageOperations.listUsers({
            where: { tenant: this.scopeTenant.getId() }
        });
        return users.map(item => TenantDataRecord.single(this.kind, item.id, item));
    }
}

export const StoredUsersReader = TenantDataReader.createImplementation({
    implementation: StoredUsersReaderImpl,
    dependencies: [AdminUsersStorageOperations, ScopeTenant]
});
