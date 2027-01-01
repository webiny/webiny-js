import { describe, test, expect, beforeEach, vi } from "vitest";
import { getStorageOps } from "~/testing/environment.js";
import { createFixedScopeTenant } from "~/features/tenancy/ScopeTenant/index.js";
import { useGqlHandler } from "../useGqlHandler";
import { Result } from "@webiny/feature/api";
import { AfterLoginEventHandler } from "~/features/security/login/index.js";
import { GetIdentityProfileUseCase } from "~/features/users/GetIdentityProfile/index.js";
import { ResolveIdentityTenantsUseCase } from "~/features/security/ResolveIdentityTenants/index.js";
import { UserStorageError } from "~/features/users/shared/errors.js";
import { FindUserRecordsUseCase } from "~/features/users/FindUserRecords/index.js";
import { UserTenantsRepository } from "~/features/users/UserTenants/index.js";
import { AdminUsersRepository } from "~/features/users/shared/abstractions.js";
import { AdminUsersStorageOperations } from "~/features/users/shared/storageAbstractions.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/index.js";
import { KeyValueStorageOperations } from "~/features/keyValueStore/index.js";
import type { Abstraction } from "@webiny/di";
import type { Container } from "@webiny/di";
import type { ApiCoreStorageOperationsBuilder } from "~/types/core.js";
import { Authenticator } from "~/features/security/authentication/Authenticator/abstractions.js";
import type { AdminUser } from "~/types/users.js";
import type { Tenant } from "~/types/tenancy.js";

/**
 * The IdP's `canAccessTenant` for each external token kind. `external` leaves it out.
 */
const externalKinds: Record<string, boolean | undefined> = {
    external: undefined,
    "external-allowed": true,
    "external-denied": false
};

/**
 * Authenticates `Bearer native:<id>` as a native identity, and `Bearer external:<id>` as an
 * identity coming from a federated IdP. `external-allowed:<id>` and `external-denied:<id>` are
 * federated identities whose IdP says they can or can't access the current tenant.
 */
class NativeAndExternalAuthenticator implements Authenticator.Interface {
    async authenticate(rawToken: string): Promise<any> {
        const token = (rawToken || "").replace(/^Bearer\s+/i, "");
        const [kind, id] = token.split(":");
        const isExternal = kind in externalKinds;
        if (kind !== "native" && !isExternal) {
            return null;
        }

        const canAccessTenant = externalKinds[kind];

        return {
            id,
            displayName: id,
            type: "admin",
            profile: {
                email: `${id}@webiny.local`,
                external: isExternal
            },
            context: canAccessTenant === undefined ? undefined : { canAccessTenant }
        };
    }
}

const testAuthenticator = () => {
    return (container: Container) => {
        container.register(
            Authenticator.createImplementation({
                implementation: NativeAndExternalAuthenticator,
                dependencies: []
            })
        );
    };
};

const afterLoginCalls: string[] = [];

const trackAfterLogin = () => {
    return (container: Container) => {
        container.registerFactory(AfterLoginEventHandler, () => ({
            handle: async (event: AfterLoginEventHandler.Event) => {
                afterLoginCalls.push(event.payload.identity.id);
            }
        }));
    };
};

/**
 * The profile read of `native:flaky` fails with a storage error.
 */
class FlakyProfileReadDecorator implements GetIdentityProfileUseCase.Interface {
    constructor(private decoratee: GetIdentityProfileUseCase.Interface) {}

    async execute(identityId: string): GetIdentityProfileUseCase.Return {
        if (identityId === "flaky") {
            return Result.fail(new UserStorageError(new Error("Storage is unavailable.")));
        }
        return this.decoratee.execute(identityId);
    }
}

const flakyProfileRead = () => {
    return (container: Container) => {
        container.registerDecorator(
            GetIdentityProfileUseCase.createDecorator({
                decorator: FlakyProfileReadDecorator,
                dependencies: []
            })
        );
    };
};

/**
 * The cross-tenant lookup of `native:flaky-lookup` fails with a storage error.
 */
class FlakyTenantLookupDecorator implements ResolveIdentityTenantsUseCase.Interface {
    constructor(private decoratee: ResolveIdentityTenantsUseCase.Interface) {}

    async execute(identityId: string): ResolveIdentityTenantsUseCase.Return {
        if (identityId === "flaky-lookup") {
            return Result.fail(new UserStorageError(new Error("Storage is unavailable.")));
        }
        return this.decoratee.execute(identityId);
    }
}

const flakyTenantLookup = () => {
    return (container: Container) => {
        container.registerDecorator(
            ResolveIdentityTenantsUseCase.createDecorator({
                decorator: FlakyTenantLookupDecorator,
                dependencies: []
            })
        );
    };
};

let lastContainer: Container | undefined;

/**
 * Keeps the container of the last request, to call use cases directly.
 */
const captureContainer = () => {
    return (container: Container) => {
        lastContainer = container;
    };
};

const createTenantData = (id: string, overrides: Partial<Tenant> = {}): Tenant => {
    return {
        id,
        name: `Tenant ${id}`,
        description: "",
        status: "enabled",
        isInstalled: true,
        settings: {},
        tags: [],
        parent: "root",
        path: `root/${id}`,
        createdOn: new Date().toISOString(),
        savedOn: new Date().toISOString(),
        ...overrides
    };
};

const createUserData = (id: string, tenant: string): AdminUser => {
    return {
        id,
        tenant,
        email: `${id}@webiny.local`,
        displayName: id,
        createdOn: new Date().toISOString(),
        createdBy: null
    };
};

const LOGIN_WITH_TENANTS = /* GraphQL */ `
    mutation Login {
        security {
            login {
                data {
                    ... on SecurityIdentity {
                        id
                        tenants {
                            id
                            name
                        }
                    }
                }
                error {
                    code
                }
            }
        }
    }
`;

const LOGIN_WITH_ERROR = /* GraphQL */ `
    mutation Login {
        security {
            login {
                data {
                    __typename
                    ... on SecurityIdentity {
                        id
                    }
                    ... on SecurityLoginTenantSelection {
                        tenants {
                            id
                            name
                        }
                    }
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

describe("Tenant-aware login", () => {
    const { install, invoke } = useGqlHandler({
        registrations: [
            testAuthenticator(),
            trackAfterLogin(),
            flakyProfileRead(),
            flakyTenantLookup(),
            captureContainer()
        ]
    });

    /** Storage built for one tenant's scope. */
    const storageOf = (tenant: string) =>
        getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore").storageOperations({
            scopeTenant: createFixedScopeTenant(tenant)
        });

    /**
     * The storage the test seeds and reads records with, across tenants. Storage ignores the tenant
     * a caller passes, so each user read and write goes to the storage of the record's (or
     * `where`'s) tenant, as it would run in that tenant's scope. The cross-tenant read
     * (`getUserAcrossTenants`) and the tenant registry are tenant-neutral.
     */
    const storage = () => {
        const root = storageOf("root");
        const users = root.usersStorageOperations;
        const usersStorageOperations: typeof users = {
            ...users,
            getUser: params =>
                storageOf(params.where.tenant).usersStorageOperations.getUser(params),
            listUsers: params =>
                storageOf(params.where.tenant).usersStorageOperations.listUsers(params),
            createUser: params =>
                storageOf(params.user.tenant).usersStorageOperations.createUser(params),
            updateUser: params =>
                storageOf(params.user.tenant).usersStorageOperations.updateUser(params),
            deleteUser: params =>
                storageOf(params.user.tenant).usersStorageOperations.deleteUser(params)
        };
        return { ...root, usersStorageOperations };
    };

    const login = async (token: string) => {
        const [response] = await invoke({
            body: { query: LOGIN_WITH_ERROR },
            headers: { authorization: `Bearer ${token}` }
        });
        return response.data.security.login;
    };

    beforeEach(async () => {
        afterLoginCalls.length = 0;

        const [response] = await install.install({ "x-tenant": "root" });
        if (response.data.system.installSystem.error) {
            throw new Error(response.data.system.installSystem.error.message);
        }

        const { tenancyStorageOperations } = storage();
        await tenancyStorageOperations.createTenant(createTenantData("acme", { name: "Acme" }));
        await tenancyStorageOperations.createTenant(createTenantData("beta", { name: "Beta" }));
        await tenancyStorageOperations.createTenant(
            createTenantData("gamma", { name: "Gamma", status: "disabled" })
        );
    });

    describe("getUserAcrossTenants", () => {
        test("returns the user's record from every given tenant that has one", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("u1", "acme") });
            await usersStorageOperations.createUser({ user: createUserData("u1", "beta") });
            await usersStorageOperations.createUser({ user: createUserData("u2", "acme") });

            const users = await usersStorageOperations.getUserAcrossTenants({
                id: "u1",
                tenants: ["root", "acme", "beta", "gamma"]
            });

            expect(users.map(user => user.tenant).sort()).toEqual(["acme", "beta"]);
            expect(users.every(user => user.id === "u1")).toBe(true);
        });

        test("returns nothing for an empty tenant list", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("u1", "acme") });

            const users = await usersStorageOperations.getUserAcrossTenants({
                id: "u1",
                tenants: []
            });

            expect(users).toEqual([]);
        });

        test("reads more than 100 tenants", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("u1", "t-149") });

            const tenants = Array.from({ length: 150 }, (_, index) => `t-${index}`);
            const users = await usersStorageOperations.getUserAcrossTenants({ id: "u1", tenants });

            expect(users.map(user => user.tenant)).toEqual(["t-149"]);
        });
    });

    describe("security.login on root", () => {
        test("a user who exists only in a sub-tenant gets that tenant, and AfterLogin is not published", async () => {
            await storage().usersStorageOperations.createUser({
                user: createUserData("sub-user", "acme")
            });

            const result = await login("native:sub-user");

            expect(result).toEqual({
                data: {
                    __typename: "SecurityLoginTenantSelection",
                    tenants: [{ id: "acme", name: "Acme" }]
                },
                error: null
            });
            expect(afterLoginCalls).toEqual([]);

            // No record was created in root.
            const rootUser = await storage().usersStorageOperations.getUser({
                where: { tenant: "root", id: "sub-user" }
            });
            expect(rootUser).toBeNull();
        });

        test("a user in several tenants gets all of them, sorted by name, without disabled tenants", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("multi", "beta") });
            await usersStorageOperations.createUser({ user: createUserData("multi", "acme") });
            await usersStorageOperations.createUser({ user: createUserData("multi", "gamma") });

            const result = await login("native:multi");

            expect(result.data.__typename).toBe("SecurityLoginTenantSelection");
            expect(result.data.tenants).toEqual([
                { id: "acme", name: "Acme" },
                { id: "beta", name: "Beta" }
            ]);
        });

        test("a user whose only tenant is disabled is not authorized", async () => {
            await storage().usersStorageOperations.createUser({
                user: createUserData("disabled-only", "gamma")
            });

            const result = await login("native:disabled-only");

            expect(result.error.code).toBe("Security/Identity/NotAuthorized");
            expect(afterLoginCalls).toEqual([]);
        });

        test("a user without a record in any tenant is not authorized", async () => {
            const result = await login("native:nobody");

            expect(result).toEqual({
                data: null,
                error: {
                    code: "Security/Identity/NotAuthorized",
                    message: "Missing user profile!",
                    data: null
                }
            });
            expect(afterLoginCalls).toEqual([]);
        });

        test("a failed profile read fails the login instead of offering tenants", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("flaky", "root") });
            await usersStorageOperations.createUser({ user: createUserData("flaky", "acme") });

            const result = await login("native:flaky");

            expect(result).toEqual({
                data: null,
                error: {
                    code: "Security/AdminUser/Persistence",
                    message: "Storage is unavailable.",
                    data: null
                }
            });
            expect(afterLoginCalls).toEqual([]);
        });

        test("a failed tenant lookup fails the login instead of saying the user has no access", async () => {
            await storage().usersStorageOperations.createUser({
                user: createUserData("flaky-lookup", "acme")
            });

            const result = await login("native:flaky-lookup");

            expect(result).toEqual({
                data: null,
                error: {
                    code: "Security/AdminUser/Persistence",
                    message: "Storage is unavailable.",
                    data: null
                }
            });
            expect(afterLoginCalls).toEqual([]);
        });

        test("a root user logs in as before, and AfterLogin is published", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("root-user", "root") });
            await usersStorageOperations.createUser({ user: createUserData("root-user", "acme") });

            const result = await login("native:root-user");

            expect(result).toEqual({
                data: { __typename: "SecurityIdentity", id: "root-user" },
                error: null
            });
            expect(afterLoginCalls).toEqual(["root-user"]);
        });

        test("a federated identity keeps today's behaviour: AfterLogin runs first and provisions the user", async () => {
            await storage().usersStorageOperations.createUser({
                user: createUserData("fed-user", "acme")
            });

            const result = await login("external:fed-user");

            expect(result).toEqual({
                data: { __typename: "SecurityIdentity", id: "fed-user" },
                error: null
            });
            expect(afterLoginCalls).toEqual(["fed-user"]);

            const rootUser = await storage().usersStorageOperations.getUser({
                where: { tenant: "root", id: "fed-user" }
            });
            expect(rootUser).toMatchObject({ id: "fed-user", tenant: "root", external: true });
        });
    });

    describe("security.login for a federated identity and the IdP's canAccessTenant", () => {
        // The test handler logs in on root.
        const getRootUser = (id: string) => {
            return storage().usersStorageOperations.getUser({ where: { tenant: "root", id } });
        };

        test("access denied: not authorized, AfterLogin is not published, and no record is created", async () => {
            const result = await login("external-denied:fed-denied");

            expect(result).toEqual({
                data: null,
                error: {
                    code: "Security/Identity/NotAuthorized",
                    message: "You can't access this tenant.",
                    data: null
                }
            });
            expect(afterLoginCalls).toEqual([]);
            expect(await getRootUser("fed-denied")).toBeFalsy();
        });

        test("access denied: an existing record is left untouched", async () => {
            const existing = {
                ...createUserData("fed-kept", "root"),
                displayName: "Kept as it was",
                external: true
            };
            await storage().usersStorageOperations.createUser({ user: existing });
            const before = await getRootUser("fed-kept");

            const result = await login("external-denied:fed-kept");

            expect(result.error).toMatchObject({ code: "Security/Identity/NotAuthorized" });
            expect(afterLoginCalls).toEqual([]);
            expect(before).toMatchObject({ displayName: "Kept as it was" });
            expect(await getRootUser("fed-kept")).toEqual(before);
        });

        test("access allowed: the record is created and the login succeeds", async () => {
            const result = await login("external-allowed:fed-allowed");

            expect(result).toEqual({
                data: { __typename: "SecurityIdentity", id: "fed-allowed" },
                error: null
            });
            expect(afterLoginCalls).toEqual(["fed-allowed"]);
            expect(await getRootUser("fed-allowed")).toMatchObject({
                id: "fed-allowed",
                tenant: "root",
                external: true
            });
        });

        test("access not set by the IdP: the record is created and the login succeeds, as before", async () => {
            const result = await login("external:fed-unset");

            expect(result).toEqual({
                data: { __typename: "SecurityIdentity", id: "fed-unset" },
                error: null
            });
            expect(afterLoginCalls).toEqual(["fed-unset"]);
            expect(await getRootUser("fed-unset")).toMatchObject({
                id: "fed-unset",
                tenant: "root"
            });
        });
    });

    describe("root's map of a user's tenants", () => {
        /** Any request gives a container to resolve from. */
        const resolve = async <T>(abstraction: Abstraction<T>): Promise<T> => {
            await login("native:nobody");
            return lastContainer!.resolve(abstraction);
        };

        const readMap = async (id: string) => {
            const result = await (await resolve(UserTenantsRepository)).get(id);
            const storages = lastContainer!.resolve(TenantStorages).list();
            const isComplete = result.value!.isCompleteOn(storages.map(storage => storage.id));
            return { tenantIds: result.value!.tenantIds.sort(), isComplete };
        };

        test("a user from before the map is added to it at the first lookup", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("legacy", "acme") });
            await usersStorageOperations.createUser({ user: createUserData("legacy", "gamma") });
            expect(await readMap("legacy")).toEqual({ tenantIds: [], isComplete: false });

            const result = await login("native:legacy");

            expect(result.data.tenants).toEqual([{ id: "acme", name: "Acme" }]);
            // Disabled tenants count: the user still has a record there.
            expect(await readMap("legacy")).toEqual({
                tenantIds: ["acme", "gamma"],
                isComplete: true
            });
        });

        test("once it's complete, a lookup trusts the map and asks no storage", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("known", "acme") });
            await login("native:known");

            // Written past the repository, so the map doesn't know it.
            await usersStorageOperations.createUser({ user: createUserData("known", "beta") });

            const result = await login("native:known");
            expect(result.data.tenants).toEqual([{ id: "acme", name: "Acme" }]);
        });

        test("finding a user's records asks the storages and corrects the map", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("partial", "acme") });
            await login("native:partial");
            await usersStorageOperations.createUser({ user: createUserData("partial", "gamma") });

            const found = await (await resolve(FindUserRecordsUseCase)).execute("partial");

            expect(found.value?.map(user => user.tenant).sort()).toEqual(["acme", "gamma"]);
            expect((await readMap("partial")).tenantIds).toEqual(["acme", "gamma"]);
        });

        test("finding the records of a user the map knows writes nothing", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("settled", "acme") });
            await login("native:settled");
            const findRecords = await resolve(FindUserRecordsUseCase);
            const set = vi.spyOn(lastContainer!.resolve(KeyValueStorageOperations), "set");

            const found = await findRecords.execute("settled");

            expect(found.value?.map(user => user.tenant)).toEqual(["acme"]);
            expect(set).not.toHaveBeenCalled();
        });

        test("a tenant without a storage is found once its record is corrected", async () => {
            const { usersStorageOperations, tenancyStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("placed", "acme") });
            await usersStorageOperations.createUser({ user: createUserData("placed", "lost") });
            const lost = createTenantData("lost", { name: "Lost" });
            const settings = { storage: "removed-storage" };
            await tenancyStorageOperations.createTenant({ ...lost, settings });

            const result = await login("native:placed");

            expect(result.data.tenants).toEqual([{ id: "acme", name: "Acme" }]);
            expect(await readMap("placed")).toEqual({ tenantIds: ["acme"], isComplete: false });
            // Nobody may conclude that the user has no record in that tenant.
            const found = await (await resolve(FindUserRecordsUseCase)).execute("placed");
            expect(found.error?.code).toBe("Security/AdminUser/Persistence");

            await tenancyStorageOperations.updateTenant(lost);

            expect((await login("native:placed")).data.tenants).toEqual([
                { id: "acme", name: "Acme" },
                { id: "lost", name: "Lost" }
            ]);
            expect(await readMap("placed")).toEqual({
                tenantIds: ["acme", "lost"],
                isComplete: true
            });
        });

        test("a user deleted while their records are looked up stays out of the map", async () => {
            const { usersStorageOperations } = storage();
            const user = createUserData("leaving", "root");
            await usersStorageOperations.createUser({ user });
            const findRecords = await resolve(FindUserRecordsUseCase);
            const repository = lastContainer!.resolve(AdminUsersRepository);
            const users = lastContainer!.resolve(AdminUsersStorageOperations);
            const readUsers = users.getUserAcrossTenants.bind(users);
            vi.spyOn(users, "getUserAcrossTenants").mockImplementationOnce(async params => {
                const found = await readUsers(params);
                await repository.delete(user);
                return found;
            });

            expect((await findRecords.execute("leaving")).value).toHaveLength(1);

            expect((await readMap("leaving")).tenantIds).toEqual([]);
            // Created again, they're in the map at once.
            await (await resolve(AdminUsersRepository)).create(user);
            expect((await readMap("leaving")).tenantIds).toEqual(["root"]);
        });

        test("creating and deleting a user keeps the map up to date", async () => {
            const user = createUserData("mapped", "root");
            const repository = await resolve(AdminUsersRepository);

            await repository.create(user);
            // Only the lookup knows whether the user is in other tenants too.
            expect(await readMap("mapped")).toEqual({ tenantIds: ["root"], isComplete: false });

            await repository.delete(user);
            expect((await readMap("mapped")).tenantIds).toEqual([]);
        });

        test("a user that can't be added to the map isn't created", async () => {
            const repository = await resolve(AdminUsersRepository);
            const store = lastContainer!.resolve(KeyValueStorageOperations);
            vi.spyOn(store, "set").mockRejectedValueOnce(new Error("Write failed"));

            const result = await repository.create(createUserData("unmapped", "root"));

            expect(result.error?.code).toBe("Security/AdminUser/Persistence");
            const where = { tenant: "root", id: "unmapped" };
            expect(await storage().usersStorageOperations.getUser({ where })).toBeNull();
        });

        test("a user whose record can't be deleted stays in the map", async () => {
            const user = createUserData("kept", "root");
            const repository = await resolve(AdminUsersRepository);
            await repository.create(user);
            const users = lastContainer!.resolve(AdminUsersStorageOperations);
            vi.spyOn(users, "deleteUser").mockRejectedValueOnce(new Error("Write failed"));

            const result = await repository.delete(user);

            expect(result.isFail()).toBe(true);
            expect((await readMap("kept")).tenantIds).toEqual(["root"]);
        });

        test("DynamoDB keeps the index that Webiny 6.5 finds a user's tenants with", async ({
            skip
        }) => {
            const usersStorage = storage().usersStorageOperations as any;
            if (!("getEntities" in usersStorage)) {
                skip();
            }
            const findIndexed = async (id: string): Promise<AdminUser[]> => {
                const items = await usersStorage.getEntities().users.queryAll({
                    partitionKey: `ADMIN_USER#${id}`,
                    options: { index: "GSI2" }
                });
                return items.map((item: { data: AdminUser }) => item.data);
            };
            const inRoot = createUserData("indexed", "root");
            const inAcme = createUserData("indexed", "acme");
            await usersStorage.createUser({ user: inRoot });
            await usersStorage.createUser({ user: inAcme });
            await usersStorage.createUser({ user: createUserData("other", "acme") });

            const renamed = { ...inAcme, firstName: "New" };
            await usersStorage.updateUser({ user: renamed });
            expect(await findIndexed("indexed")).toEqual([renamed, inRoot]);

            await usersStorage.deleteUser({ user: inAcme });
            expect(await findIndexed("indexed")).toEqual([inRoot]);
        });

        test("an existing SQL table gets the index on its first use", async ({ skip }) => {
            const knex = (globalThis as any).__testKnex;
            if (!knex) {
                skip();
            }
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("u1", "acme") });

            const [{ name: table }] = await knex("sqlite_master")
                .where("type", "table")
                .andWhere("name", "like", "%webiny_core_admin_users");
            const indexNames = async (): Promise<string[]> => {
                const indexes = await knex.raw(`PRAGMA index_list("${table}")`);
                return indexes.map((index: { name: string }) => index.name);
            };
            const idIndex = `${table}_id_index`;
            expect(await indexNames()).toContain(idIndex);

            // A table created before the index existed, seen by a new process.
            await knex.raw(`DROP INDEX "${idIndex}"`);
            for (const manager of (globalThis as any).__sqlTableManagers) {
                manager.reset();
            }

            const users = await usersStorageOperations.getUserAcrossTenants({
                id: "u1",
                tenants: ["root", "acme"]
            });

            expect(users.map(user => user.tenant)).toEqual(["acme"]);
            expect(await indexNames()).toContain(idIndex);
        });

        test("a record left behind by a deleted tenant is not offered", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("orphan", "deleted") });
            await usersStorageOperations.createUser({ user: createUserData("orphan", "acme") });

            const result = await login("native:orphan");

            expect(result.data.tenants).toEqual([{ id: "acme", name: "Acme" }]);
        });

        test("login returns the identity's tenants, for switching between them", async () => {
            const { usersStorageOperations } = storage();
            await usersStorageOperations.createUser({ user: createUserData("multi", "root") });
            await usersStorageOperations.createUser({ user: createUserData("multi", "beta") });
            await usersStorageOperations.createUser({ user: createUserData("multi", "gamma") });

            const [response] = await invoke({
                body: { query: LOGIN_WITH_TENANTS },
                headers: { authorization: "Bearer native:multi" }
            });

            expect(response.data.security.login).toEqual({
                data: {
                    id: "multi",
                    tenants: [
                        { id: "beta", name: "Beta" },
                        { id: "root", name: "Root" }
                    ]
                },
                error: null
            });
        });
    });
});
