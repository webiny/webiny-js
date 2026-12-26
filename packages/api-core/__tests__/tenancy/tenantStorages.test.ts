import { describe, expect, it } from "vitest";
import type { Container } from "@webiny/di";
import { createAbstraction } from "@webiny/feature/api";
import { RequestContainer } from "@webiny/api-kernel-core";
import type { InputContext, NextFunction } from "@webiny/api-kernel-core";
import {
    createTestHttpHandler,
    TestHttpInputHandler
} from "@webiny/api-kernel-core/features/testing";
import { ApiCoreFeature } from "~/ApiCoreFeature.js";
import {
    ApiCoreStorageOperationsFactory,
    registerApiCoreStorageOperations,
    TenancyStorageOperationsFactory
} from "~/features/storageOperations/abstractions.js";
import { getStorageOps } from "~/testing/environment.js";
import { Logger, NullLogger } from "~/features/logger/index.js";
import { TenantContext } from "~/features/tenancy/TenantContext/index.js";
import {
    TenantNeutralRequestFeature,
    TenantScope,
    TenantScopeRegistration,
    TenantScopes,
    TenantScopeInBuildError,
    TenantScopesRootFeature,
    TenantStorageNotConfiguredError
} from "~/features/tenancy/TenantScopes/index.js";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/index.js";
import { TenantStorageBackend } from "~/features/tenancy/TenantStorages/index.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/index.js";
import { TenantStorageNotRecordedError } from "~/features/tenancy/TenantStorages/index.js";
import { createDefaultTenantStorageBackend } from "~/features/tenancy/TenantStorages/index.js";
import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import { GetTenantByIdUseCase } from "~/features/tenancy/GetTenantById/index.js";
import {
    GlobalKeyValueStore,
    KeyValueStorageOperations,
    KeyValueStore
} from "~/features/keyValueStore/index.js";
import { BuildParamsFeature } from "~/features/buildParams/feature.js";
import type { ApiCoreStorageOperationsBuilder } from "~/types/core.js";
import type {
    Tenant,
    TenancyStorageOperations as ITenancyStorageOperations
} from "~/types/tenancy.js";
import { TestAuthenticator } from "../mocks/TestAuthenticator.js";
import { TestAuthorizer } from "../mocks/TestAuthorizer.js";
import { AuthTriggerHandler } from "../handlers/AuthTriggerHandler.js";
import { TestHttpTenantSource } from "../handlers/TestHttpTenantSource.js";
import { useGqlHandler } from "../useGqlHandler.js";

/**
 * Per-tenant storage: a tenant's scope runs on the storage its `settings.storage` names, every
 * request starts in root's scope (where every tenant's record is), and a scope on another storage
 * reaches root's data (tenant records, the global key-value store) through root's scope.
 *
 * Two storages, each an in-memory fake: `default` (root's, and the tenant registry's) and `other`.
 */

const createTenant = (id: string, overrides: Partial<Tenant> = {}): Tenant => {
    const now = new Date().toISOString();
    return {
        id,
        name: id,
        description: "",
        status: "enabled",
        isInstalled: true,
        settings: {},
        tags: [],
        parent: id === "root" ? null : "root",
        path: id === "root" ? "root" : `root/${id}`,
        createdOn: now,
        savedOn: now,
        ...overrides
    };
};

class InMemoryTenancy implements ITenancyStorageOperations {
    public readonly tenants = new Map<string, Tenant>();

    constructor(
        tenants: Tenant[],
        private readonly log: string[]
    ) {
        tenants.forEach(tenant => this.tenants.set(tenant.id, tenant));
    }

    async getTenantsByIds(ids: readonly string[]) {
        this.log.push(`read:${ids.join(",")}`);
        return ids.map(id => this.tenants.get(id)).filter(Boolean) as Tenant[];
    }

    async listTenants() {
        return [...this.tenants.values()];
    }

    async createTenant(tenant: Tenant) {
        this.tenants.set(tenant.id, tenant);
        return tenant;
    }

    async updateTenant(tenant: Tenant) {
        this.tenants.set(tenant.id, tenant);
        return tenant;
    }

    async recordTenantStorage(tenant: Tenant, storage: string): Promise<Tenant | null> {
        const stored = this.tenants.get(tenant.id);
        if (!stored) {
            return null;
        }
        const recorded = {
            ...stored,
            settings: TenantStorageId.from(storage).recordIn(stored.settings)
        };
        this.tenants.set(tenant.id, recorded);
        return recorded;
    }

    async deleteTenant(id: string) {
        this.tenants.delete(id);
    }
}

/** A key-value storage that keeps every record as `scope/key`. */
class InMemoryKeyValue implements KeyValueStorageOperations.Interface {
    public readonly records = new Map<string, unknown>();

    async get(key: string, scope: string) {
        const id = `${scope}/${key}`;
        if (!this.records.has(id)) {
            return null;
        }
        return { key, value: this.records.get(id) };
    }

    async set(key: string, value: unknown, scope: string) {
        this.records.set(`${scope}/${key}`, value);
        return true;
    }

    async delete(key: string, scope: string) {
        return this.records.delete(`${scope}/${key}`);
    }

    async list() {
        return { items: [], lastKey: null };
    }
}

/*
 * What a storage registers in a scope that the other must never see: a decorator, an event handler
 * (one of many) and a task.
 */
interface IProbeService {
    describe(): string;
}

const ProbeService = createAbstraction<IProbeService>("Test/ProbeService");
const ProbeEventHandler = createAbstraction<{ storage: string }>("Test/ProbeEventHandler");
const ProbeTask = createAbstraction<{ storage: string }>("Test/ProbeTask");

class PlainProbeService implements IProbeService {
    describe() {
        return "plain";
    }
}

const PlainProbe = ProbeService.createImplementation({
    implementation: PlainProbeService,
    dependencies: []
});

class DefaultStorageDecoratorImpl implements IProbeService {
    constructor(private readonly decoratee: IProbeService) {}

    describe() {
        return `default(${this.decoratee.describe()})`;
    }
}

const DefaultStorageDecorator = ProbeService.createDecorator({
    decorator: DefaultStorageDecoratorImpl,
    dependencies: []
});

interface FakeStorage {
    id: string;
    isDefault: boolean;
    tenancy: InMemoryTenancy;
    keyValue: InMemoryKeyValue;
    /** How many scopes the storage's backend registered into: its connection is opened there. */
    scopes: number;
}

const createFakeStorage = (
    id: string,
    tenancy: InMemoryTenancy,
    isDefault = false
): FakeStorage => {
    return { id, isDefault, tenancy, keyValue: new InMemoryKeyValue(), scopes: 0 };
};

/**
 * A fake storage's backend: the core storage on its own key-value store and tenant registry (the
 * other storage's registry is never read, since tenant records are root's), plus its probes.
 */
const createBackend = (
    storage: FakeStorage,
    coreStorage: ApiCoreStorageOperationsBuilder
): TenantStorageBackend.Interface => {
    const registerCore = (container: Container) => {
        storage.scopes++;
        registerApiCoreStorageOperations(container, params => ({
            ...coreStorage(params),
            tenancyStorageOperations: storage.tenancy,
            keyValueStorageOperations: storage.keyValue
        }));
        container.registerInstance(ProbeEventHandler, { storage: storage.id });
        container.registerInstance(ProbeTask, { storage: storage.id });
        if (storage.isDefault) {
            container.registerDecorator(DefaultStorageDecorator);
        }
    };

    if (storage.isDefault) {
        // A main storage has no id of its own.
        const id = storage.id === "default" ? undefined : storage.id;
        return {
            ...createDefaultTenantStorageBackend({ id, type: "fake" }),
            registerScope: registerCore
        };
    }
    return {
        id: storage.id,
        label: "Other",
        type: "fake",
        isDefault: false,
        registerScope: registerCore
    };
};

interface ProbeContext {
    tenantScopes: TenantScopes.Interface;
    container: Container;
}

type Probe = (ctx: ProbeContext) => Promise<unknown>;

const createProbeHandler = (
    options: {
        tenants?: Tenant[];
        /** The default storage's id: a tenant storage's, marked as the default. Default: a main storage. */
        defaultId?: string;
        /** Runs while each scope registers, after the core features. */
        onRegister?: (scope: Container) => Promise<void>;
    } = {}
) => {
    const coreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore").storageOperations;
    const log: string[] = [];
    const tenancy = new InMemoryTenancy(
        options.tenants ?? [
            // Root names another storage: it doesn't route root.
            createTenant("root", { settings: { storage: "other" } }),
            createTenant("acme"),
            createTenant("beta", { settings: { storage: "other" } }),
            createTenant("ghost", { settings: { storage: "removed" } })
        ],
        log
    );
    const storages = {
        default: createFakeStorage(options.defaultId ?? "default", tenancy, true),
        // Never read: tenant records are root's data, on the default storage.
        other: createFakeStorage("other", new InMemoryTenancy([], log))
    };

    let root: Container | undefined;
    const requestContainers: Container[] = [];
    let probe: Probe = async () => null;

    class ProbeDecorator implements TestHttpInputHandler.Interface {
        constructor(
            public readonly tenantScopes: TenantScopes.Interface,
            public readonly container: Container,
            // The router it replaces is never called.
            private decoratee: TestHttpInputHandler.Interface
        ) {}

        execute(_ctx: InputContext, _next: NextFunction): Promise<unknown> {
            return probe(this);
        }
    }

    const ProbeHandler = TestHttpInputHandler.createDecorator({
        decorator: ProbeDecorator,
        dependencies: [TenantScopes, RequestContainer]
    });

    const handler = createTestHttpHandler({
        root: container => {
            root = container;
            container.register(TestAuthenticator);
            container.register(TestAuthorizer);
            container.registerDecorator(ProbeHandler);
            container.registerDecorator(AuthTriggerHandler);
            BuildParamsFeature.register(container);
            TenantScopesRootFeature.register(container);
            container.register(TestHttpTenantSource);
            // The storages, as a deploy declares them: in the root, one backend each.
            container.registerInstance(
                TenantStorageBackend,
                createBackend(storages.default, coreStorage)
            );
            container.registerInstance(
                TenantStorageBackend,
                createBackend(storages.other, coreStorage)
            );
        },
        child: container => {
            requestContainers.push(container);
            container.registerInstance(Logger, new NullLogger());
            TenantNeutralRequestFeature.register(container);
            container.registerInstance(TenantScopeRegistration, {
                register: async scope => {
                    log.push(`build:${scope.resolve(TenantScope).tenant.id}`);
                    ApiCoreFeature.register(scope, { tenantScope: true });
                    scope.register(PlainProbe);
                    await options.onRegister?.(scope);
                }
            });
        }
    });

    const run = <T>(tenant: string | null, fn: (ctx: ProbeContext) => Promise<T>): Promise<T> => {
        probe = fn;
        log.length = 0;
        const headers: Record<string, string> = tenant ? { "x-tenant": tenant } : {};
        return handler({ method: "POST", path: "/probe", headers }) as unknown as Promise<T>;
    };

    return {
        run,
        log,
        tenancy,
        storages,
        getRoot: () => root!,
        getRequestContainer: () => requestContainers[requestContainers.length - 1]
    };
};

/** What the scope the probe runs in is on. */
const describeScope = (container: Container) => {
    const scope = container.resolve(TenantScope);
    return {
        tenant: container.resolve(TenantContext).getTenant().id,
        storage: scope.storage,
        handlers: container.resolveAll(ProbeEventHandler).map(handler => handler.storage),
        tasks: container.resolveAll(ProbeTask).map(task => task.storage),
        service: container.resolve(ProbeService).describe()
    };
};

const getTenant = async (ctx: ProbeContext, id: string): Promise<Tenant> => {
    const result = await ctx.container.resolve(GetTenantByIdUseCase).execute(id);
    return result.value as Tenant;
};

describe("Per-tenant storage", () => {
    it("runs a tenant's scope on the storage its settings name, and a tenant without one on the default", async () => {
        const { run, storages } = createProbeHandler();

        const beta = await run("beta", async ctx => describeScope(ctx.container));
        const acme = await run("acme", async ctx => describeScope(ctx.container));

        expect(beta).toEqual({
            tenant: "beta",
            storage: "other",
            handlers: ["other"],
            tasks: ["other"],
            service: "plain"
        });
        expect(acme).toEqual({
            tenant: "acme",
            storage: "default",
            handlers: ["default"],
            tasks: ["default"],
            service: "default(plain)"
        });
        // Each request built root's scope on the default storage, and its tenant's on its own.
        expect(storages.other.scopes).toBe(1);
        expect(storages.default.scopes).toBe(3);
    });

    it("runs root on the default storage even when root's settings name another", async () => {
        const { run, storages } = createProbeHandler();

        const result = await run(null, async ctx => {
            const inRoot = await ctx.tenantScopes.withRootTenant(async scope => {
                return { tenant: scope.tenant.id, storage: scope.storage };
            });
            return { request: describeScope(ctx.container), inRoot };
        });

        expect(result.request).toMatchObject({ tenant: "root", storage: "default" });
        expect(result.inRoot).toEqual({ tenant: "root", storage: "default" });
        expect(storages.other.scopes).toBe(0);
    });

    it("reads a sub-tenant's record in root's scope, then runs the request in the sub-tenant's", async () => {
        const { run, log } = createProbeHandler();

        await run("beta", async () => null);
        // Root's scope is built first and reads root's own record, then the requested tenant's.
        expect(log).toEqual(["read:root", "build:root", "read:beta", "build:beta"]);

        await run(null, async () => null);
        // A request to root builds only root's scope.
        expect(log).toEqual(["read:root", "build:root"]);
    });

    it("keeps every storage out of the process and request containers", async () => {
        const { run, getRoot, getRequestContainer } = createProbeHandler();

        await run("beta", async () => null);

        for (const container of [getRoot(), getRequestContainer()]) {
            for (const abstraction of [
                TenancyStorageOperations,
                TenancyStorageOperationsFactory,
                ApiCoreStorageOperationsFactory,
                KeyValueStorageOperations,
                GlobalKeyValueStore,
                GetTenantByIdUseCase,
                ProbeEventHandler,
                ProbeTask
            ]) {
                expect(container.resolveAll(abstraction as never)).toEqual([]);
            }
        }
        // The root holds the storages: what each registers in a scope, not the storage itself.
        expect(
            getRoot()
                .resolve(TenantStorages)
                .list()
                .map(storage => storage.id)
        ).toEqual(["default", "other"]);
    });

    it("reads and writes tenant records and the global key-value store in root's scope", async () => {
        const { run, tenancy, storages } = createProbeHandler();

        const result = await run("beta", async ctx => {
            const records = ctx.container.resolve(TenancyStorageOperations);
            await records.createTenant(createTenant("gamma", { parent: "beta" }));
            const acme = await getTenant(ctx, "acme");

            const global = ctx.container.resolve(GlobalKeyValueStore);
            await global.set("claim", "taken");
            const claim = await global.get("claim");

            await ctx.container.resolve(KeyValueStore).set("own", "beta's");
            return { acme: acme.id, claim: claim.value };
        });

        expect(result).toEqual({ acme: "acme", claim: "taken" });
        // Root's data, on the default storage.
        expect(tenancy.tenants.has("gamma")).toBe(true);
        expect(storages.other.tenancy.tenants.size).toBe(0);
        expect(storages.default.keyValue.records.get("global/claim")).toBe("taken");
        // The tenant's own key-value store stays on the tenant's storage.
        expect(storages.other.keyValue.records.get("beta/own")).toBe("beta's");
        expect(storages.default.keyValue.records.has("beta/own")).toBe(false);
        expect(storages.other.keyValue.records.has("global/claim")).toBe(false);
    });

    it("builds a scope on the storage asked for, cached apart from the tenant's own", async () => {
        const { run } = createProbeHandler();

        const result = await run("acme", async ctx => {
            const acme = await getTenant(ctx, "acme");
            const own = await ctx.tenantScopes.withTenant(acme, async scope => scope);
            const onOther = await ctx.tenantScopes.withTenant(acme, async scope => scope, {
                storage: "other"
            });
            const again = await ctx.tenantScopes.withTenant(acme, async scope => scope, {
                storage: "other"
            });
            return {
                own: own.storage,
                ownIsRequestScope: own === ctx.container.resolve(TenantScope),
                onOther: onOther.storage,
                otherHandlers: onOther.resolveAll(ProbeEventHandler).map(h => h.storage),
                apart: own !== onOther,
                cached: again === onOther
            };
        });

        expect(result).toEqual({
            own: "default",
            ownIsRequestScope: true,
            onOther: "other",
            otherHandlers: ["other"],
            apart: true,
            cached: true
        });
    });

    it("fails a tenant on a storage the deploy doesn't declare, before anything connects to it", async () => {
        const { run, storages } = createProbeHandler();

        const result = await run("acme", async ctx => {
            const ghost = await getTenant(ctx, "ghost");
            const before = storages.default.scopes + storages.other.scopes;
            const error = await ctx.tenantScopes
                .withTenant(ghost, async () => null)
                .catch(error => error);
            return { error, opened: storages.default.scopes + storages.other.scopes - before };
        });

        expect(result.error).toBeInstanceOf(TenantStorageNotConfiguredError);
        expect(result.error.message).toContain(`storage "removed" is not configured`);
        expect(result.opened).toBe(0);
    });

    it("fails a request to a tenant on an undeclared storage with the same error", async () => {
        const { run } = createProbeHandler();

        const error = await run("ghost", async () => null).catch(error => error);

        expect(error).toBeInstanceOf(TenantStorageNotConfiguredError);
    });

    it("fails code that enters root's scope while root's scope registers, instead of waiting for it", async () => {
        const { run } = createProbeHandler({
            onRegister: async scope => {
                if (scope.resolve(TenantScope).tenant.id !== "root") {
                    return;
                }
                await scope.resolve(TenantScopes).withRootTenant(async () => null);
            }
        });

        const error = await run("acme", async () => null).catch(error => error);

        expect(error).toBeInstanceOf(TenantScopeInBuildError);
    });

    it("runs the request in root's scope with the bootstrap root before the system is installed", async () => {
        const { run, log } = createProbeHandler({ tenants: [] });

        const result = await run(null, async ctx => {
            const tenant = ctx.container.resolve(TenantContext).getTenant();
            return { id: tenant.id, isInstalled: tenant.isInstalled };
        });

        expect(result).toEqual({ id: "root", isInstalled: false });
        expect(log).toEqual(["read:root", "build:root"]);
    });

    it("installs the system in the bootstrap root's scope, and runs later requests on the real root", async () => {
        const roots: Pick<Tenant, "id" | "isInstalled">[] = [];
        const { install } = useGqlHandler({
            registrations: [
                (scope: Container) => {
                    const { id, isInstalled } = scope.resolve(TenantScope).tenant;
                    roots.push({ id, isInstalled });
                }
            ]
        });

        const [before] = await install.isInstalled();
        const [installed] = await install.install();
        const [after] = await install.isInstalled();

        expect(before.data.system.isSystemInstalled.data).toBe(false);
        expect(installed.data.system.installSystem.data).toBe(true);
        expect(after.data.system.isSystemInstalled.data).toBe(true);
        // One scope per request, root's: the bootstrap root until the install created the real one.
        expect(roots).toEqual([
            { id: "root", isInstalled: false },
            { id: "root", isInstalled: false },
            { id: "root", isInstalled: true }
        ]);
    });
});

describe("Per-tenant storage, with a tenant storage as the default one", () => {
    const MAIN = "main";
    const createHandler = () => {
        return createProbeHandler({
            defaultId: MAIN,
            tenants: [
                createTenant("root", { settings: { storage: MAIN } }),
                createTenant("acme", { settings: { storage: MAIN } }),
                createTenant("beta", { settings: { storage: "other" } }),
                createTenant("lost"),
                createTenant("stale", { settings: { storage: "default" } })
            ]
        });
    };

    it("runs root, and a tenant that names it, on the flagged storage", async () => {
        const { run, storages } = createHandler();

        const root = await run(null, async ctx => describeScope(ctx.container));
        const acme = await run("acme", async ctx => describeScope(ctx.container));

        expect(root).toMatchObject({ tenant: "root", storage: MAIN, handlers: [MAIN] });
        expect(acme).toMatchObject({ tenant: "acme", storage: MAIN, handlers: [MAIN] });
        expect(storages.other.scopes).toBe(0);
    });

    it("shares one scope between a tenant's own storage and the same storage asked for by id", async () => {
        const { run } = createHandler();

        const same = await run("acme", async ctx => {
            const acme = await getTenant(ctx, "acme");
            const own = await ctx.tenantScopes.withTenant(acme, async scope => scope);
            const asked = await ctx.tenantScopes.withTenant(acme, async scope => scope, {
                storage: MAIN
            });
            return own === asked;
        });

        expect(same).toBe(true);
    });

    it("sends another storage's catalog and global key-value calls to the flagged one", async () => {
        const { run, tenancy, storages } = createHandler();

        await run("beta", async ctx => {
            const records = ctx.container.resolve(TenancyStorageOperations);
            await records.createTenant(createTenant("gamma", { parent: "beta" }));
            await ctx.container.resolve(GlobalKeyValueStore).set("claim", "taken");
        });

        expect(tenancy.tenants.has("gamma")).toBe(true);
        expect(storages.default.keyValue.records.get("global/claim")).toBe("taken");
        expect(storages.other.tenancy.tenants.size).toBe(0);
        expect(storages.other.keyValue.records.size).toBe(0);
    });

    it.each([
        [
            "names no storage",
            "lost",
            TenantStorageNotRecordedError,
            `tenant "lost" names no storage`
        ],
        [
            "names `default`, which no storage here is",
            "stale",
            TenantStorageNotConfiguredError,
            `storage "default" is not configured`
        ]
    ])("refuses a tenant that %s, before opening a storage", async (_, id, type, message) => {
        const { run, storages, tenancy } = createHandler();
        const settings = { ...tenancy.tenants.get(id)!.settings };

        const result = await run(null, async ctx => {
            const tenant = await getTenant(ctx, id);
            const before = storages.default.scopes + storages.other.scopes;
            const error = await ctx.tenantScopes
                .withTenant(tenant, async () => null)
                .catch(error => error);
            return { error, opened: storages.default.scopes + storages.other.scopes - before };
        });

        expect(result.error).toBeInstanceOf(type);
        expect(result.error.message).toContain(message);
        expect(result.opened).toBe(0);
        // Nothing guessed a storage for its record either.
        expect(tenancy.tenants.get(id)!.settings).toEqual(settings);
    });
});
