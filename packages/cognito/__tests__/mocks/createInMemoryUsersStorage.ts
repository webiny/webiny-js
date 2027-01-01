import type { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import type { AdminUsersStorageOperations } from "@webiny/api-core/types/users.js";

/* The users of every tenant on a storage of its own, next to the one the test preset has. */
export const createInMemoryUsersStorage = () => {
    const storage = {
        rows: [] as AdminUser[],
        isDown: false,
        forTenant(scopeTenant: ScopeTenant.Interface): AdminUsersStorageOperations {
            const list = (isIncluded: (user: AdminUser) => boolean) => {
                if (storage.isDown) {
                    throw new Error("The storage is down.");
                }
                return storage.rows.filter(isIncluded);
            };
            const isOwn = (user: AdminUser) => user.tenant === scopeTenant.getId();
            const remove = (id: string) => {
                storage.rows = storage.rows.filter(user => user.id !== id || !isOwn(user));
            };
            const save = async ({ user }: { user: AdminUser }) => {
                remove(user.id);
                storage.rows.push({ ...user, tenant: scopeTenant.getId() });
                return user;
            };

            return {
                getUser: async ({ where: { id, email } }) => {
                    const matches = (user: AdminUser) =>
                        id ? user.id === id : user.email === email;
                    return list(user => isOwn(user) && matches(user))[0] ?? null;
                },
                getUserAcrossTenants: async ({ id, tenants }) => {
                    return list(user => user.id === id && tenants.includes(user.tenant));
                },
                listUsers: async ({ where: { id_in } }) => {
                    return list(user => isOwn(user) && (!id_in || id_in.includes(user.id)));
                },
                createUser: save,
                updateUser: save,
                deleteUser: async ({ user }) => remove(user.id)
            } as AdminUsersStorageOperations;
        }
    };
    return storage;
};
