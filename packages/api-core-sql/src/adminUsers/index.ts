import type { Knex } from "knex";
import type {
    AdminUser,
    AdminUsersStorageOperations,
    StorageOperationsGetUserAcrossTenantsParams,
    StorageOperationsGetUserParams,
    StorageOperationsListUserRecordsParams,
    StorageOperationsListUsersParams
} from "@webiny/api-core/types/users.js";
import WebinyError from "@webiny/error";
import type { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import type { TableManager } from "~/TableManager.js";
import { sortItems } from "~/sortItems.js";
import { AdminUsersTable } from "./AdminUsersTable.js";

interface CreateStorageOperationsParams {
    knex: Knex;
    tableManager: TableManager;
    /** The tenant the storage acts on: its scope's. */
    scopeTenant: ScopeTenant.Interface;
}

export const createStorageOperations = (
    params: CreateStorageOperationsParams
): AdminUsersStorageOperations => {
    const { knex, tableManager, scopeTenant } = params;

    /** The user with its scope's tenant, whatever tenant it carries. */
    const inScope = <T extends AdminUser>(user: T): T => {
        return { ...user, tenant: scopeTenant.getId() };
    };

    const users = new AdminUsersTable(knex, tableManager);

    return {
        async getUser<TUser extends AdminUser = AdminUser>(
            params: StorageOperationsGetUserParams
        ): Promise<TUser | null> {
            await users.ensure();

            const {
                where: { id, email }
            } = params;
            const tenant = scopeTenant.getId();

            try {
                if (id) {
                    const row = await users
                        .query()
                        .where("tenant", tenant)
                        .andWhere("id", id)
                        .first();

                    return row ? users.toRecord<TUser>(row) : null;
                }

                const row = await users
                    .query()
                    .where("tenant", tenant)
                    .andWhere("email", email as string)
                    .first();

                return row ? users.toRecord<TUser>(row) : null;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not load user.",
                    code: "GET_ADMIN_USERS_ERROR",
                    data: { id, email }
                });
            }
        },

        // Cross-tenant by design: one user's records in the given tenants, not the scope's tenant.
        async getUserAcrossTenants<TUser extends AdminUser = AdminUser>(
            params: StorageOperationsGetUserAcrossTenantsParams
        ): Promise<TUser[]> {
            const { id, tenants } = params;
            if (tenants.length === 0) {
                return [];
            }

            await users.ensure();

            try {
                const rows = await users.query().where("id", id).whereIn("tenant", tenants);

                return rows.map(row => users.toRecord<TUser>(row));
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not load user across tenants.",
                    code: "GET_ADMIN_USER_ACROSS_TENANTS_ERROR",
                    data: { id, tenants }
                });
            }
        },

        // Cross-tenant by design: every tenant's record of one user.
        async listUserRecords<TUser extends AdminUser = AdminUser>(
            params: StorageOperationsListUserRecordsParams
        ): Promise<TUser[]> {
            await users.ensure();

            const { id } = params;

            try {
                const rows = await users.query().where("id", id);

                return rows.map(row => users.toRecord<TUser>(row));
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not list user records.",
                    code: "LIST_ADMIN_USER_RECORDS_ERROR",
                    data: { id }
                });
            }
        },

        async listUsers<TUser extends AdminUser = AdminUser>(
            params: StorageOperationsListUsersParams
        ): Promise<TUser[]> {
            await users.ensure();

            const { where, sort } = params;

            try {
                const rows = await users.query().where("tenant", scopeTenant.getId());

                let items = rows.map(row => users.toRecord<TUser>(row));

                items = sortItems(items, sort);

                const { id_in, teams_in } = where;

                return items.filter(item => {
                    if (Array.isArray(id_in) && !id_in.includes(item.id)) {
                        return false;
                    }
                    if (Array.isArray(teams_in)) {
                        return (item.teams || []).some(team => teams_in.includes(team));
                    }
                    return true;
                });
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not list users.",
                    code: "LIST_ADMIN_USERS_ERROR"
                });
            }
        },

        async createUser<TUser extends AdminUser = AdminUser>({
            user
        }: {
            user: TUser;
        }): Promise<TUser> {
            user = inScope(user);
            await users.ensure();

            try {
                const row = users.toRow(user);
                await users.query().insert(row);

                return user;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not create admin user.",
                    code: "CREATE_ADMIN_USER_ERROR",
                    data: { user }
                });
            }
        },

        async updateUser<TUser extends AdminUser = AdminUser>({
            user
        }: {
            user: TUser;
        }): Promise<TUser> {
            user = inScope(user);
            await users.ensure();

            try {
                const row = users.toRow(user);
                await users
                    .query()
                    .where("tenant", user.tenant)
                    .andWhere("id", user.id)
                    .update(row);

                return user;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not update user.",
                    code: "UPDATE_ADMIN_USER_ERROR",
                    data: { user }
                });
            }
        },

        async deleteUser<TUser extends AdminUser = AdminUser>({
            user
        }: {
            user: TUser;
        }): Promise<void> {
            user = inScope(user);
            await users.ensure();

            try {
                await users.query().where("tenant", user.tenant).andWhere("id", user.id).delete();
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not delete user.",
                    code: "DELETE_ADMIN_USER_ERROR",
                    data: { user }
                });
            }
        }
    };
};
