import { afterEach, describe, expect, it, vi } from "vitest";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { Extension as TenantManagerExtension } from "@webiny/tenant-manager/api/Extension.js";
import {
    createMultiStorageServer,
    type CreateMultiStorageServerOptions,
    type MultiStorageServer
} from "./createMultiStorageServer.js";
import { createStorageProbe, type ScopeRun } from "./storageProbe.js";
import { admin, INSTALL, LOGIN } from "./installAndLogIn.js";
import { listTables, rowsByTenant, tablesWithTenant } from "./storageRows.js";

/**
 * The Tenant Manager on a server with root on SQLite (the default storage) and extra PGlite
 * storages, one of them retired: root picks a new tenant's storage, install writes it to the core
 * tenant's `settings.storage` before any installer runs, and it can't change once installed. With
 * SQLite only, there is nothing to pick.
 */

const PG = "local-pg";
const RETIRED = "old-pg";
const DOWN = "down-pg";

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

const CREATE_TENANT = /* GraphQL */ `
    mutation CreateTenant($input: CreateTenantInput!) {
        tenantManager {
            createTenant(input: $input) {
                data
                error {
                    code
                    message
                }
            }
        }
    }
`;

const UPDATE_TENANT = /* GraphQL */ `
    mutation UpdateTenant($tenantId: ID!, $input: UpdateTenantInput!) {
        tenantManager {
            updateTenant(tenantId: $tenantId, input: $input) {
                data
                error {
                    code
                    message
                }
            }
        }
    }
`;

const INSTALL_TENANT = /* GraphQL */ `
    mutation InstallTenant($tenantId: ID!) {
        tenantManager {
            installTenant(tenantId: $tenantId) {
                data
                error {
                    code
                    message
                }
            }
        }
    }
`;

const LIST_TENANTS = /* GraphQL */ `
    query ListTenants {
        tenantManager {
            listTenants(descendants: true) {
                data {
                    id
                    values
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const LIST_STORAGES = /* GraphQL */ `
    query ListStorages {
        tenantManager {
            listStorages {
                data {
                    storages {
                        id
                        label
                        type
                        isDefault
                        retired
                        canMoveTenantsFrom
                        canMoveTenantsTo
                    }
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const GET_TENANT_MODEL = /* GraphQL */ `
    query GetTenantModel {
        getContentModel(modelId: "wbyTenant") {
            data {
                fields {
                    fieldId
                    settings
                    predefinedValues {
                        values {
                            value
                            selected
                        }
                    }
                }
            }
            error {
                code
                message
            }
        }
    }
`;

const GET_TENANT_ENTRY = /* GraphQL */ `
    query GetTenantEntry($entryId: ID!) {
        getTenant(entryId: $entryId) {
            data {
                values {
                    extensions {
                        storage
                    }
                }
            }
            error {
                code
                message
            }
        }
    }
`;

interface Setup {
    server: MultiStorageServer;
    token: string;
}

interface StartOptions extends Partial<CreateMultiStorageServerOptions> {
    /** Whether the databases are an earlier server's, with root installed. Default: `false`. */
    isInstalled?: boolean;
}

const start = async ({ isInstalled, ...options }: StartOptions = {}): Promise<Setup> => {
    const probe = createStorageProbe();
    const server = await createMultiStorageServer({
        defaultStorage: "sqlite",
        extraStorages: [PG, RETIRED, DOWN],
        retired: [RETIRED],
        extensions: [probe.extension, tenantManager],
        ...options
    });

    if (!isInstalled) {
        const install = await server.graphql(INSTALL, {
            installationInput: [{ app: "SelfHostedAuth", data: admin }]
        });
        expect(install.body.data.system.installSystem).toEqual({ data: true, error: null });
    }
    const login = await server.graphql(LOGIN, { email: admin.email, password: admin.password });
    return { server, token: login.body.data.selfHostedAuthLogin.data.token };
};

describe("api-composition-standalone-sql — the Tenant Manager picks a tenant's storage", () => {
    let setup: Setup;

    const send = async (
        query: string,
        variables: Record<string, unknown> = {},
        tenant = "root"
    ) => {
        const result = await setup.server.graphql(query, variables, {
            token: setup.token,
            tenant
        });
        expect(result.body.errors).toBeUndefined();
        return result.body.data;
    };

    const createTenant = async (input: Record<string, unknown>, as = "root") => {
        const data = await send(CREATE_TENANT, { input }, as);
        expect(data.tenantManager.createTenant).toEqual({ data: true, error: null });
    };

    const installTenant = async (tenantId: string) => {
        const data = await send(INSTALL_TENANT, { tenantId });
        return data.tenantManager.installTenant;
    };

    const scopeOf = async (tenant: string): Promise<ScopeRun> => {
        return (await send("{ probeScope }", {}, tenant)).probeScope;
    };

    const listStorages = async () => {
        return (await send(LIST_STORAGES)).tenantManager.listStorages;
    };

    /** The core tenants, on SQLite (root's storage, which holds every tenant record). */
    const coreTenants = async (): Promise<{ id: string; data: string }[]> => {
        const knex = setup.server.connections.default;
        const table = Object.keys(await listTables(knex)).find(name =>
            name.endsWith("webiny_core_tenants")
        );
        return table ? knex(table).select("id", "data") : [];
    };

    const coreTenantIds = async (): Promise<string[]> => {
        const rows = await coreTenants();
        return rows.map(row => row.id);
    };

    /** The storage each core tenant's record names, exactly as stored. */
    const recordedStorages = async (): Promise<Record<string, unknown>> => {
        const rows = await coreTenants();
        return Object.fromEntries(
            rows.map(row => [row.id, JSON.parse(row.data).settings?.storage])
        );
    };

    /** The Storage field of the Tenant model, or `undefined`. */
    const storageField = async () => {
        const result = await setup.server.graphql(
            GET_TENANT_MODEL,
            {},
            { token: setup.token, path: "/cms/manage" }
        );
        expect(result.body.errors).toBeUndefined();
        const { data, error } = result.body.data.getContentModel;
        expect(error).toBeNull();
        const extensions = data.fields.find(
            (field: { fieldId: string }) => field.fieldId === "extensions"
        );
        return (extensions.settings.fields ?? []).find(
            (field: { fieldId: string }) => field.fieldId === "storage"
        );
    };

    /** The tenant's storage as the Tenant form reads it, from root's CMS. */
    const storageInForm = async (tenantId: string) => {
        const result = await setup.server.graphql(
            GET_TENANT_ENTRY,
            { entryId: tenantId },
            { token: setup.token, path: "/cms/manage" }
        );
        expect(result.body.errors).toBeUndefined();
        const { data, error } = result.body.data.getTenant;
        expect(error).toBeNull();
        return data.values.extensions?.storage;
    };

    const entryOf = async (tenantId: string) => {
        const list = (await send(LIST_TENANTS)).tenantManager.listTenants;
        expect(list.error).toBeNull();
        return list.data.find((tenant: { id: string }) => tenant.id === tenantId);
    };

    afterEach(async () => {
        await setup?.server.close();
        vi.restoreAllMocks();
    });

    describe("with more than one storage", () => {
        it("installs a tenant on the storage its entry chose, and its installers seed that storage", async () => {
            setup = await start();

            await createTenant({ id: "acme-pg", name: "Acme", extensions: { storage: PG } });
            expect(await installTenant("acme-pg")).toEqual({ data: true, error: null });

            // The core tenant names the storage, so its scope runs there.
            expect(await scopeOf("acme-pg")).toEqual({
                tenant: "acme-pg",
                storage: PG,
                dialect: "postgresql"
            });

            // The installers wrote its system data (the Full Access role, ...) to PGlite only.
            const onSqlite = await rowsByTenant(setup.server.connections.default);
            const onPglite = await rowsByTenant(setup.server.connections[PG]);
            expect(tablesWithTenant(onSqlite, "acme-pg")).toEqual([]);
            expect(tablesWithTenant(onPglite, "acme-pg")).toContain("webiny_core_roles");

            // The entry shows the storage it was installed on.
            expect((await entryOf("acme-pg")).values.extensions.storage).toBe(PG);
        });

        it("refuses to install root's tenant with no storage selected, before creating anything", async () => {
            setup = await start();

            await createTenant({ id: "acme-none", name: "None" });
            expect(await installTenant("acme-none")).toEqual({
                data: null,
                error: {
                    code: "TenantManager/Storage/NotSelected",
                    message: 'Select a storage for tenant "acme-none" before installing it!'
                }
            });

            expect(await coreTenantIds()).not.toContain("acme-none");
            const entry = await entryOf("acme-none");
            expect(entry.values.isInstalled).toBe(false);
            expect(entry.values.extensions?.storage ?? null).toBeNull();

            // Once one is selected, it installs there.
            await send(UPDATE_TENANT, {
                tenantId: "acme-none",
                input: { extensions: { storage: "default" } }
            });
            expect(await installTenant("acme-none")).toEqual({ data: true, error: null });
            expect((await scopeOf("acme-none")).storage).toBe("default");
        });

        it("records the storage of every tenant, root's and a sub-tenant's included", async () => {
            setup = await start();

            await createTenant({
                id: "acme-sqlite",
                name: "SQLite",
                extensions: { storage: "default" }
            });
            await installTenant("acme-sqlite");
            await createTenant({ id: "client", name: "Client", extensions: { storage: PG } });
            await installTenant("client");
            await createTenant({ id: "client-one", name: "Client one" }, "client");
            await installTenant("client-one");

            expect(await recordedStorages()).toEqual({
                root: "default",
                "acme-sqlite": "default",
                client: PG,
                "client-one": PG
            });
        });

        it("refuses a storage that isn't configured or is retired, before creating anything", async () => {
            setup = await start();

            // The Storage field only takes the deploy's storages, so an undeclared one is refused
            // when the entry is created.
            const nope = await send(CREATE_TENANT, {
                input: { id: "acme-nope", name: "Nope", extensions: { storage: "nope" } }
            });
            expect(nope.tenantManager.createTenant.error).toMatchObject({
                code: "TenantManager/Tenant/Create",
                message: "Validation failed."
            });

            // A retired storage is still an option (its tenants keep showing it), so install refuses it.
            await createTenant({ id: "acme-old", name: "Old", extensions: { storage: RETIRED } });
            const retired = await installTenant("acme-old");
            expect(retired.error).toMatchObject({
                code: "TenantManager/Storage/NotAvailable",
                message: `Storage "${RETIRED}" is retired: new tenants can't be placed on it!`
            });

            // No core tenant was created for either.
            const ids = await coreTenantIds();
            expect(ids).not.toContain("acme-nope");
            expect(ids).not.toContain("acme-old");
            expect(await entryOf("acme-nope")).toBeUndefined();
            expect((await entryOf("acme-old")).values.isInstalled).toBe(false);
        });

        it("refuses a storage that can't be reached before any installer runs, and removes the tenant", async () => {
            setup = await start();
            await setup.server.connections[DOWN].destroy();

            await createTenant({ id: "acme-down", name: "Down", extensions: { storage: DOWN } });
            const result = await installTenant("acme-down");
            expect(result.error.code).toBe("TenantManager/Tenant/Install");
            expect(result.error.message).toContain(`Storage "${DOWN}" can't take the tenant`);
            expect(result.error.message).toContain("not reachable");

            expect(await coreTenantIds()).not.toContain("acme-down");
        });

        it("installs a tenant created by a sub-tenant on its creator's storage, whatever its entry says", async () => {
            setup = await start();

            await createTenant({ id: "client-a", name: "Client A", extensions: { storage: PG } });
            expect(await installTenant("client-a")).toEqual({ data: true, error: null });

            // Client A creates its own tenant; its entry names the default storage.
            await createTenant(
                { id: "client-a-one", name: "Client A one", extensions: { storage: "default" } },
                "client-a"
            );
            // Before it's installed, its entry already names its creator's.
            expect((await entryOf("client-a-one")).values).toMatchObject({
                isInstalled: false,
                extensions: { storage: PG }
            });
            expect(await installTenant("client-a-one")).toEqual({ data: true, error: null });

            expect(await scopeOf("client-a-one")).toEqual({
                tenant: "client-a-one",
                storage: PG,
                dialect: "postgresql"
            });
            expect((await entryOf("client-a-one")).values.extensions.storage).toBe(PG);
        });

        it("refuses to change an installed tenant's storage, and never copies it to the core tenant", async () => {
            setup = await start();

            await createTenant({ id: "acme-lock", name: "Acme", extensions: { storage: PG } });

            // Before install, the storage can still change.
            const before = await send(UPDATE_TENANT, {
                tenantId: "acme-lock",
                input: { extensions: { storage: "default" } }
            });
            expect(before.tenantManager.updateTenant.error).toBeNull();
            await send(UPDATE_TENANT, {
                tenantId: "acme-lock",
                input: { extensions: { storage: PG } }
            });
            expect(await installTenant("acme-lock")).toEqual({ data: true, error: null });

            const changed = await send(UPDATE_TENANT, {
                tenantId: "acme-lock",
                input: { extensions: { storage: "default" } }
            });
            expect(changed.tenantManager.updateTenant.error.message).toContain(
                `Tenant "acme-lock" is installed: its storage can't be changed by editing it!`
            );

            // A rename syncs the name to the core tenant, keeps the entry's storage, and the core
            // tenant stays on its storage.
            const renamed = await send(UPDATE_TENANT, {
                tenantId: "acme-lock",
                input: { name: "Acme renamed", description: "Renamed", extensions: {} }
            });
            expect(renamed.tenantManager.updateTenant).toEqual({ data: true, error: null });

            const entry = await entryOf("acme-lock");
            expect(entry.values.name).toBe("Acme renamed");
            expect(entry.values.extensions.storage).toBe(PG);
            expect((await scopeOf("acme-lock")).storage).toBe(PG);
        });

        it("lists the deploy's storages, the retired one flagged, and no tenants", async () => {
            setup = await start();

            const { data, error } = await listStorages();
            expect(error).toBeNull();

            // The default storage is named after its family; the retired one is marked.
            expect(data).toEqual({
                storages: [
                    {
                        id: "default",
                        label: "Default (SQLite)",
                        type: "sqlite",
                        isDefault: true,
                        retired: false,
                        canMoveTenantsFrom: false,
                        canMoveTenantsTo: false
                    },
                    {
                        id: PG,
                        label: `PGlite ${PG}`,
                        type: "postgres",
                        isDefault: false,
                        retired: false,
                        canMoveTenantsFrom: true,
                        canMoveTenantsTo: true
                    },
                    {
                        id: RETIRED,
                        label: `PGlite ${RETIRED} (retired)`,
                        type: "postgres",
                        isDefault: false,
                        retired: true,
                        canMoveTenantsFrom: true,
                        canMoveTenantsTo: false
                    },
                    {
                        id: DOWN,
                        label: `PGlite ${DOWN}`,
                        type: "postgres",
                        isDefault: false,
                        retired: false,
                        canMoveTenantsFrom: true,
                        canMoveTenantsTo: true
                    }
                ]
            });
        });

        it("offers every storage in the Tenant form's Storage field, and preselects none", async () => {
            setup = await start();

            const storage = await storageField();

            expect(storage.settings?.defaultValue ?? null).toBeNull();
            const { values } = storage.predefinedValues;
            expect(values.map((option: { value: string }) => option.value)).toEqual([
                "default",
                PG,
                RETIRED,
                DOWN
            ]);
            expect(values.some((option: { selected?: boolean }) => option.selected)).toBe(false);
        });

        it("counts a retired storage: root still picks", async () => {
            setup = await start({ extraStorages: [RETIRED] });

            expect(await storageField()).toBeDefined();
            await createTenant({ id: "acme", name: "Acme" });
            const { error } = await installTenant("acme");
            expect(error.code).toBe("TenantManager/Storage/NotSelected");
        });

        it("names the storage marked as the default one, which holds root", async () => {
            setup = await start({
                defaultStorage: null,
                extraStorages: ["eu", "main"],
                retired: [],
                flagged: "main"
            });

            const { data } = await listStorages();
            expect(data.storages).toEqual([
                {
                    id: "main",
                    label: "Default (PGlite main)",
                    type: "postgres",
                    isDefault: true,
                    retired: false,
                    canMoveTenantsFrom: true,
                    canMoveTenantsTo: true
                },
                {
                    id: "eu",
                    label: "PGlite eu",
                    type: "postgres",
                    isDefault: false,
                    retired: false,
                    canMoveTenantsFrom: true,
                    canMoveTenantsTo: true
                }
            ]);
            expect((await storageField()).settings?.defaultValue ?? null).toBeNull();
        });

        it("shows on the entry the storage the tenant runs on, even when core had it elsewhere", async () => {
            setup = await start();

            // An entry that says one storage, and a core tenant with the same id on another.
            await createTenant({
                id: "mixed-up",
                name: "Mixed",
                extensions: { storage: "default" }
            });
            const created = await send(
                `mutation { createStorageTenant(id: "mixed-up", storage: "${PG}") }`
            );
            expect(created.createStorageTenant).toBe(true);

            expect(await installTenant("mixed-up")).toEqual({ data: true, error: null });
            expect((await entryOf("mixed-up")).values.extensions.storage).toBe(PG);
        });
    });

    describe("with one storage", () => {
        const oneStorage: StartOptions = { extraStorages: [], retired: [] };

        it("has nothing to pick: no Storage field, and a new tenant is recorded on that storage", async () => {
            setup = await start(oneStorage);

            expect(await storageField()).toBeUndefined();
            const { data } = await listStorages();
            expect(data.storages.map((storage: { id: string }) => storage.id)).toEqual(["default"]);

            await createTenant({ id: "acme", name: "Acme" });
            expect(await installTenant("acme")).toEqual({ data: true, error: null });

            expect((await scopeOf("acme")).storage).toBe("default");
            expect(await recordedStorages()).toEqual({ root: "default", acme: "default" });
            expect((await entryOf("acme")).values.isInstalled).toBe(true);
        });

        it("shows the storage of the tenants installed before a second one was declared", async () => {
            setup = await start(oneStorage);
            await createTenant({ id: "acme", name: "Acme" });
            await installTenant("acme");
            await createTenant({ id: "acme-one", name: "Acme one" }, "acme");
            await createTenant({ id: "later", name: "Later" });
            await setup.server.close();

            setup = await start({ extraStorages: [PG], retired: [], isInstalled: true });

            // In the list, through the SDK and in the form.
            expect((await entryOf("acme")).values.extensions.storage).toBe("default");
            expect(await storageInForm("acme")).toBe("default");
            // A sub-tenant's tenant, not installed yet, goes on its creator's.
            expect(await storageInForm("acme-one")).toBe("default");
            // Nobody picked the one root created and didn't install.
            expect((await storageInForm("later")) ?? null).toBeNull();

            // The form sends back what it shows, and the tenant can be saved.
            const saved = await send(UPDATE_TENANT, {
                tenantId: "acme",
                input: { name: "Acme 2", extensions: { storage: "default" } }
            });
            expect(saved.tenantManager.updateTenant).toEqual({ data: true, error: null });

            const moved = await send(UPDATE_TENANT, {
                tenantId: "acme",
                input: { extensions: { storage: PG } }
            });
            expect(moved.tenantManager.updateTenant.error.message).toContain(
                `Tenant "acme" is installed: its storage can't be changed by editing it!`
            );
        });
    });
});
