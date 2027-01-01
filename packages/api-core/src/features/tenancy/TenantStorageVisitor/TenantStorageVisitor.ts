import { setTimeout as wait } from "node:timers/promises";
import { Result } from "@webiny/feature/api";
import { StorageVisitResult } from "~/domain/tenancy/StorageVisitResult.js";
import { ListTenantsUseCase } from "~/features/tenancy/ListTenants/index.js";
import { TenantContext } from "~/features/tenancy/TenantContext/abstractions.js";
import { TenantScope } from "~/features/tenancy/TenantScopes/abstractions.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import { TenantStorageNotConfiguredError } from "~/features/tenancy/TenantScopes/errors.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/abstractions.js";
import type { Tenant } from "~/types/tenancy.js";
import { TenantStorageVisitor as Abstraction } from "./abstractions.js";
import { StorageVisitTimeoutError } from "./errors.js";
import { TenantsNotListedError } from "./errors.js";

interface StorageToVisit {
    storage: string;
    tenants: Tenant[];
}

class TenantStorageVisitorImpl implements Abstraction.Interface {
    public constructor(
        private readonly listTenants: ListTenantsUseCase.Interface,
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly tenantContext: TenantContext.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly currentScope: TenantScope.Interface | undefined
    ) {}

    public async visit<T>(
        cb: Abstraction.Visit<T>,
        { filter = () => true, answerWithinMs }: Abstraction.Options = {}
    ): Promise<Result<Abstraction.VisitResult<T>, Abstraction.Error>> {
        const listed = await this.listInstalledTenants();
        if (listed.isFail()) {
            return Result.fail(listed.error);
        }
        const { tenantsByStorage, unplaced } = this.groupByStorage(listed.value);
        const storageIds = this.storages.list().map(storage => storage.id);
        const asked = storageIds.filter(filter);
        const results = new Map<string, T>();
        const failures = new Map<string, Error>();

        const toVisit = this.inOrder(asked).flatMap(storage => {
            const tenants = tenantsByStorage.get(storage);
            return tenants ? [{ storage, tenants }] : [];
        });
        const visits =
            answerWithinMs === undefined
                ? await this.visitInTurn(toVisit, cb)
                : await this.visitTogether(toVisit, cb, answerWithinMs);
        visits.forEach((visit, index) => {
            const { storage } = toVisit[index];
            if (visit.isFail()) {
                failures.set(storage, visit.error);
            } else {
                results.set(storage, visit.value);
            }
        });

        return Result.ok(
            StorageVisitResult.create({ storageIds: asked, results, failures, unplaced })
        );
    }

    private async visitInTurn<T>(
        toVisit: StorageToVisit[],
        cb: Abstraction.Visit<T>
    ): Promise<Result<T, Error>[]> {
        const visits: Result<T, Error>[] = [];
        for (const { storage, tenants } of toVisit) {
            visits.push(await this.settle(this.visitStorage(storage, tenants, cb)));
        }
        return visits;
    }

    private visitTogether<T>(
        toVisit: StorageToVisit[],
        cb: Abstraction.Visit<T>,
        limitMs: number
    ): Promise<Result<T, Error>[]> {
        return Promise.all(
            toVisit.map(({ storage, tenants }) => {
                const visit = this.visitStorage(storage, tenants, cb);
                return this.settle(this.limitTime(visit, storage, limitMs));
            })
        );
    }

    private async visitStorage<T>(
        storage: string,
        tenants: Tenant[],
        cb: Abstraction.Visit<T>
    ): Promise<T> {
        return this.tenantScopes.withTenant(
            this.pickScopeTenant(storage, tenants),
            scope => cb(scope, tenants),
            // A disabled tenant's data counts too.
            { storage, allowDisabled: true }
        );
    }

    private async limitTime<T>(visit: Promise<T>, storage: string, limitMs: number): Promise<T> {
        const timer = new AbortController();
        const timeout = wait(limitMs, undefined, { signal: timer.signal }).then(() => {
            throw new StorageVisitTimeoutError(storage, limitMs);
        });
        try {
            return await Promise.race([visit, timeout]);
        } finally {
            timer.abort();
        }
    }

    private async settle<T>(visit: Promise<T>): Promise<Result<T, Error>> {
        try {
            return Result.ok(await visit);
        } catch (error) {
            return Result.fail(error as Error);
        }
    }

    private async listInstalledTenants(): Promise<Result<Tenant[], Abstraction.Error>> {
        try {
            const listed = await this.listTenants.execute();
            if (listed.isFail()) {
                return Result.fail(new TenantsNotListedError(listed.error));
            }
            // An uninstalled tenant has no data yet.
            return Result.ok(listed.value.filter(tenant => tenant.isInstalled));
        } catch (error) {
            return Result.fail(new TenantsNotListedError(error as Error));
        }
    }

    private groupByStorage(tenants: Tenant[]) {
        const tenantsByStorage = new Map<string, Tenant[]>();
        const unplaced: Error[] = [];
        for (const tenant of tenants) {
            try {
                const storage = this.storages.forTenant(tenant).toString();
                if (!this.storages.get(storage)) {
                    throw new TenantStorageNotConfiguredError(storage, tenant.id);
                }
                const onStorage = tenantsByStorage.get(storage) ?? [];
                onStorage.push(tenant);
                tenantsByStorage.set(storage, onStorage);
            } catch (error) {
                unplaced.push(error as Error);
            }
        }
        return { tenantsByStorage, unplaced };
    }

    private inOrder(storages: string[]): string[] {
        const defaults = storages.filter(storage => this.storages.isDefault(storage));
        const others = storages.filter(storage => !this.storages.isDefault(storage));
        return [...defaults, ...others.sort()];
    }

    private pickScopeTenant(storage: string, tenants: Tenant[]): Tenant {
        // The scope this runs in is built already.
        const currentStorage = this.currentScope?.storage ?? this.storages.getDefault().id;
        return storage === currentStorage ? this.tenantContext.getTenant() : tenants[0];
    }
}

export const TenantStorageVisitor = Abstraction.createImplementation({
    implementation: TenantStorageVisitorImpl,
    dependencies: [
        ListTenantsUseCase,
        TenantScopes,
        TenantContext,
        TenantStorages,
        [TenantScope, { optional: true }]
    ]
});
