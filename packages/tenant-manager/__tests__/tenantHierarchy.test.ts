import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import { createCmsTestHandler } from "@webiny/api-headless-cms-testing";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { ResolveIdentityTenantsUseCase } from "@webiny/api-core/exports/api/security.js";
import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase as CoreGetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { EntryBeforeCreateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/events.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/abstractions.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { Extension } from "~/api/Extension.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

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

const tenantMutation = (name: string) => /* GraphQL */ `
    mutation Run($tenantId: ID!) {
        tenantManager {
            ${name}(tenantId: $tenantId) {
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

const LIST_TENANTS = /* GraphQL */ `
    query ListTenants($descendants: Boolean, $limit: Int, $after: String) {
        tenantManager {
            listTenants(descendants: $descendants, limit: $limit, after: $after) {
                data {
                    id
                    values
                }
                meta {
                    cursor
                    hasMoreItems
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const LIST_ACCESSIBLE_TENANTS = /* GraphQL */ `
    query ListAccessibleTenants($search: String, $limit: Int) {
        tenantManager {
            listAccessibleTenants(search: $search, limit: $limit) {
                data {
                    id
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

/* What a tenant admin holds in its own tenant. */
const TENANT_ADMIN = [{ name: "tm.*" }];

/**
 * One identity, with the Tenant Manager permission in the tenants listed and none anywhere else,
 * root included, unless `inRoot` gives it full access there.
 */
/**
 * Strips the parent and path from a new entry whose id starts with `legacy`, as entries were
 * stored before the Tenant Manager recorded them.
 */
class LegacyEntryHandler implements EntryBeforeCreateEventHandler.Interface {
    async handle(event: EntryBeforeCreateEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;
        if (model.modelId === TENANT_MODEL_ID && entry.entryId.startsWith("legacy")) {
            delete entry.values.parent;
            delete entry.values.path;
        }
    }
}

const LegacyEntry = EntryBeforeCreateEventHandler.createImplementation({
    implementation: LegacyEntryHandler,
    dependencies: []
});

/* `userTenants`: the tenants the identity has a user record in, which decide the switcher's list. */
const createHandler = (tenants: string[], inRoot = true, userTenants?: string[]) => {
    const byTenant: Record<string, { name: string }[]> = {};
    for (const tenant of tenants) {
        byTenant[tenant] = TENANT_ADMIN;
    }
    byTenant.root = inRoot ? [{ name: "*" }] : [];
    return createCmsTestHandler({
        permissions: [],
        permissionsByTenant: byTenant,
        setup: container => {
            Extension.register(container);
            container.register(LegacyEntry);
            if (userTenants) {
                container.registerInstance(ResolveIdentityTenantsUseCase, {
                    execute: async () => Result.ok(userTenants.map(id => ({ id, name: id })))
                } as any);
            }
        }
    });
};

type Handler = ReturnType<typeof createHandler>;

const run = async (handler: Handler, tenant: string, query: string, variables: object = {}) => {
    const [body] = await handler.invoke({
        body: { query, variables },
        headers: { "x-tenant": tenant }
    });
    if (body.errors) {
        throw new Error(JSON.stringify(body.errors));
    }
    return body.data.tenantManager;
};

const createTenant = async (handler: Handler, as: string, id: string) => {
    const result = await run(handler, as, CREATE_TENANT, { input: { id, name: `Tenant ${id}` } });
    expect(result.createTenant).toEqual({ data: true, error: null });
};

const call = async (handler: Handler, as: string, mutation: string, tenantId: string) => {
    const result = await run(handler, as, tenantMutation(mutation), { tenantId });
    return result[mutation];
};

/* Every page of the list, `limit` tenants at a time. */
const listPages = async (handler: Handler, as: string, descendants?: boolean, limit?: number) => {
    const pages: string[][] = [];
    let after: string | null = null;
    do {
        const result = await run(handler, as, LIST_TENANTS, { descendants, limit, after });
        const { data, meta, error } = result.listTenants;
        expect(error).toBe(null);
        pages.push((data as { id: string }[]).map(tenant => tenant.id));
        after = meta.hasMoreItems ? meta.cursor : null;
    } while (after);
    return pages;
};

const listTenantIds = async (handler: Handler, as: string, descendants?: boolean) => {
    return (await listPages(handler, as, descendants)).flat().sort();
};

/* Root's scope (the request's own), to read what's stored. */
const getRootContainer = async (handler: Handler) => {
    const { container } = await handler.getContext<{ container: Container }>();
    return container;
};

const getCoreTenant = async (handler: Handler, id: string) => {
    const container = await getRootContainer(handler);
    const result = await container.resolve(CoreGetTenantByIdUseCase).execute(id);
    return result.isOk() ? result.value : null;
};

/* The tenant's entry in root's CMS. */
const getRootEntry = async (handler: Handler, id: string) => {
    const container = await getRootContainer(handler);
    return container.resolve(IdentityContext).withoutAuthorization(async () => {
        const model = await container.resolve(GetModelUseCase).execute(TENANT_MODEL_ID);
        const entry = await container
            .resolve(GetEntryByIdUseCase)
            .execute(model.value!, `${id}#0001`);
        return entry.isOk() ? entry.value : null;
    });
};

/* Root creates and installs A; A's admin creates and installs A1; A1's creates and installs A1a. */
const createTree = async (userTenants?: string[]) => {
    const handler = createHandler(["acme", "acme-one"], true, userTenants);
    await createTenant(handler, "root", "acme");
    expect(await call(handler, "root", "installTenant", "acme")).toEqual({
        data: true,
        error: null
    });
    await createTenant(handler, "acme", "acme-one");
    expect(await call(handler, "acme", "installTenant", "acme-one")).toEqual({
        data: true,
        error: null
    });
    await createTenant(handler, "acme-one", "acme-one-a");
    expect(await call(handler, "acme-one", "installTenant", "acme-one-a")).toEqual({
        data: true,
        error: null
    });
    /* A sibling of A, root's. */
    await createTenant(handler, "root", "beta");
    expect(await call(handler, "root", "installTenant", "beta")).toEqual({
        data: true,
        error: null
    });
    return handler;
};

describe("Tenant manager runs on root", () => {
    it("keeps a sub-tenant's tenants in root's CMS, with the creator as their parent", async () => {
        const handler = await createTree();

        expect(await getRootEntry(handler, "acme-one")).toMatchObject({
            values: { parent: "acme", isInstalled: true, status: "enabled" }
        });
        expect(await getRootEntry(handler, "acme-one-a")).toMatchObject({
            values: { parent: "acme-one", path: "root/acme/acme-one/acme-one-a" }
        });
        expect(await getCoreTenant(handler, "acme-one-a")).toMatchObject({
            parent: "acme-one",
            path: "root/acme/acme-one/acme-one-a"
        });

        /* Only root has the Tenant model: no tenant below it can hold Tenant Manager entries. */
        const container = await getRootContainer(handler);
        const tenantScopes = container.resolve(TenantScopes);
        const listModelIds = (scope: TenantScope.Interface) => {
            return scope.resolve(IdentityContext).withoutAuthorization(async () => {
                const models = await scope
                    .resolve(ListModelsUseCase)
                    .execute({ includePlugins: true, includePrivate: true });
                return models.value!.map(model => model.modelId);
            });
        };
        const modelIds = async (tenant: string) => {
            if (tenant === "root") {
                return tenantScopes.withRootTenant(listModelIds);
            }
            const core = await container.resolve(CoreGetTenantByIdUseCase).execute(tenant);
            return tenantScopes.withTenant(core.value!, listModelIds);
        };
        expect(await modelIds("root")).toContain(TENANT_MODEL_ID);
        expect(await modelIds("acme")).not.toContain(TENANT_MODEL_ID);
        expect(await modelIds("acme-one")).not.toContain(TENANT_MODEL_ID);
    });

    it("lets a sub-tenant list its children, or all its descendants", async () => {
        const handler = await createTree();
        /* Not installed yet, but A's. */
        await createTenant(handler, "acme", "acme-two");

        expect(await listTenantIds(handler, "acme")).toEqual(["acme-one", "acme-two"]);
        expect(await listTenantIds(handler, "acme", true)).toEqual([
            "acme-one",
            "acme-one-a",
            "acme-two"
        ]);
        expect(await listTenantIds(handler, "acme-one", true)).toEqual(["acme-one-a"]);
        expect(await listTenantIds(handler, "root")).toEqual(["acme", "beta"]);
        expect(await listTenantIds(handler, "root", true)).toEqual([
            "acme",
            "acme-one",
            "acme-one-a",
            "acme-two",
            "beta"
        ]);
    });

    it("pages through the tenants below the current one", async () => {
        const handler = await createTree();
        await createTenant(handler, "acme", "acme-two");

        const rootPages = await listPages(handler, "root", true, 2);
        expect(rootPages.map(page => page.length)).toEqual([2, 2, 1]);
        expect(rootPages.flat().sort()).toEqual([
            "acme",
            "acme-one",
            "acme-one-a",
            "acme-two",
            "beta"
        ]);

        const acmePages = await listPages(handler, "acme", true, 1);
        expect(acmePages).toHaveLength(3);
        expect(acmePages.flat().sort()).toEqual(["acme-one", "acme-one-a", "acme-two"]);
    });

    it("lists every installed tenant for root's switcher, next to the paged list", async () => {
        const handler = await createTree(["root"]);
        /* Not installed: not in the switcher, but in the paged list. */
        await createTenant(handler, "acme", "acme-two");

        const all = await run(handler, "root", LIST_ACCESSIBLE_TENANTS);
        expect(all.listAccessibleTenants).toEqual({
            data: [{ id: "acme" }, { id: "acme-one" }, { id: "acme-one-a" }, { id: "beta" }],
            error: null
        });

        const found = await run(handler, "root", LIST_ACCESSIBLE_TENANTS, { search: "acme-one" });
        expect(found.listAccessibleTenants.data).toEqual([
            { id: "acme-one" },
            { id: "acme-one-a" }
        ]);

        expect(await listTenantIds(handler, "root", true)).toContain("acme-two");
    });

    it("lists as many tenants as the limit asks for, and every one without a limit", async () => {
        const handler = await createTree(["root"]);
        /* 12 installed tenants with the four of the tree. */
        for (let i = 1; i <= 8; i++) {
            const id = `extra-${i}`;
            await createTenant(handler, "root", id);
            expect(await call(handler, "root", "installTenant", id)).toEqual({
                data: true,
                error: null
            });
        }

        const limited = await run(handler, "root", LIST_ACCESSIBLE_TENANTS, { limit: 11 });
        expect(limited.listAccessibleTenants.data).toHaveLength(11);

        const all = await run(handler, "root", LIST_ACCESSIBLE_TENANTS);
        expect(all.listAccessibleTenants.data).toHaveLength(12);

        const found = await run(handler, "root", LIST_ACCESSIBLE_TENANTS, { search: "Tenant" });
        expect(found.listAccessibleTenants.data).toHaveLength(12);
    });

    it("lists only their own tenants for the switcher of a user outside root", async () => {
        await createTree();
        /* A user of two tenants, with no permissions in root or anywhere else. */
        const handler = createHandler([], false, ["acme-one-a", "beta"]);

        const own = await run(handler, "beta", LIST_ACCESSIBLE_TENANTS);
        expect(own.listAccessibleTenants).toEqual({
            data: [{ id: "acme-one-a" }, { id: "beta" }],
            error: null
        });

        const found = await run(handler, "beta", LIST_ACCESSIBLE_TENANTS, { search: "beta" });
        expect(found.listAccessibleTenants.data).toEqual([{ id: "beta" }]);
    });

    it("lists an entry stored without a parent as root's child", async () => {
        const handler = await createTree();
        /* Created, not installed, before the Tenant Manager recorded parents. */
        await createTenant(handler, "root", "legacy-one");
        const legacy = await getRootEntry(handler, "legacy-one");
        expect(legacy?.values.parent ?? null).toBe(null);
        expect(legacy?.values.path ?? null).toBe(null);

        expect(await listTenantIds(handler, "root")).toEqual(["acme", "beta", "legacy-one"]);
        expect(await listTenantIds(handler, "root", true)).toContain("legacy-one");
        expect(await listTenantIds(handler, "acme", true)).not.toContain("legacy-one");
    });

    it("lets a sub-tenant admin without permissions in root manage every tenant below it, and nothing else", async () => {
        const setup = await createTree();
        const handler = createHandler(["acme"], false);
        await createTenant(setup, "acme", "acme-two");

        /* A grandchild (created by A1) and a child that isn't installed. */
        for (const tenantId of ["acme-one-a", "acme-two"]) {
            const updated = await run(handler, "acme", UPDATE_TENANT, {
                tenantId,
                input: { name: `Renamed ${tenantId}`, description: `About ${tenantId}` }
            });
            expect(updated.updateTenant).toEqual({ data: true, error: null });
        }
        expect(await getRootEntry(handler, "acme-two")).toMatchObject({
            values: { name: "Renamed acme-two", parent: "acme" }
        });
        /* The rename reaches the core tenant. */
        expect(await getCoreTenant(handler, "acme-one-a")).toMatchObject({
            name: "Renamed acme-one-a",
            description: "About acme-one-a"
        });

        expect(await call(handler, "acme", "installTenant", "acme-two")).toEqual({
            data: true,
            error: null
        });
        expect(await getCoreTenant(handler, "acme-two")).toMatchObject({
            parent: "acme",
            path: "root/acme/acme-two",
            status: "enabled"
        });

        expect(await call(handler, "acme", "disableTenant", "acme-one-a")).toEqual({
            data: true,
            error: null
        });
        expect(await getCoreTenant(handler, "acme-one-a")).toMatchObject({ status: "disabled" });
        expect(await call(handler, "acme", "enableTenant", "acme-one-a")).toEqual({
            data: true,
            error: null
        });
        expect(await getCoreTenant(handler, "acme-one-a")).toMatchObject({ status: "enabled" });

        /* A1 has a sub-tenant: it can't be deleted until A1a is. */
        expect(await call(handler, "acme", "deleteTenant", "acme-one")).toMatchObject({
            error: { code: "TenantManager/Tenant/HasChildren" }
        });
        expect(await call(handler, "acme", "deleteTenant", "acme-one-a")).toEqual({
            data: true,
            error: null
        });
        expect(await getCoreTenant(handler, "acme-one-a")).toBe(null);
        expect(await getRootEntry(handler, "acme-one-a")).toBe(null);

        /* Outside A's subtree: root's child B, root itself, and A itself. */
        for (const tenantId of ["beta", "root", "acme"]) {
            for (const mutation of ["installTenant", "disableTenant", "enableTenant"]) {
                const result = await call(handler, "acme", mutation, tenantId);
                expect(result.data).toBe(null);
                expect([
                    "TenantManager/Tenant/NotChild",
                    "TenantManager/Tenant/NotFound"
                ]).toContain(result.error.code);
            }
            const deleted = await call(handler, "acme", "deleteTenant", tenantId);
            expect(deleted.data).toBe(null);
            const updated = await run(handler, "acme", UPDATE_TENANT, {
                tenantId,
                input: { name: "Taken over" }
            });
            expect(updated.updateTenant.data).toBe(null);
        }
        expect(await getCoreTenant(handler, "beta")).toMatchObject({ name: "Tenant beta" });

        /* An entry root created and didn't install is root's, not A's. */
        await createTenant(setup, "root", "cyan");
        expect((await call(handler, "acme", "installTenant", "cyan")).error.code).toBe(
            "TenantManager/Tenant/NotFound"
        );
        expect((await call(handler, "acme", "deleteTenant", "cyan")).error.code).toBe(
            "TenantManager/Tenant/NotFound"
        );
        expect(await getRootEntry(handler, "cyan")).not.toBe(null);
    });

    it("lets root manage a grandchild that a sub-tenant created", async () => {
        const handler = await createTree();
        await createTenant(handler, "acme", "acme-two");

        expect(await call(handler, "root", "installTenant", "acme-two")).toEqual({
            data: true,
            error: null
        });
        expect(await getCoreTenant(handler, "acme-two")).toMatchObject({
            parent: "acme",
            path: "root/acme/acme-two"
        });

        expect(await call(handler, "root", "disableTenant", "acme-two")).toEqual({
            data: true,
            error: null
        });
        expect(await call(handler, "root", "enableTenant", "acme-two")).toEqual({
            data: true,
            error: null
        });
        expect(await call(handler, "root", "deleteTenant", "acme-two")).toEqual({
            data: true,
            error: null
        });
        expect(await getCoreTenant(handler, "acme-two")).toBe(null);
    });
});
