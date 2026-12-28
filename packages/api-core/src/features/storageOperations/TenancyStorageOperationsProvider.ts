import { createImplementation } from "@webiny/feature/api";
import type { TenancyStorageOperations } from "~/types/tenancy.js";
import {
    ApiCoreStorageOperationsFactory,
    TenancyStorageOperationsFactory,
    TenancyStorageOperationsProvider
} from "./abstractions.js";
import { MissingTenancyStorageOperationsError } from "./errors.js";
import { tenantNeutralScopeTenant } from "~/features/tenancy/ScopeTenant/scopeTenants.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/abstractions.js";
import { StorageRecordingTenancyStorageOperations } from "~/features/tenancy/TenantStorages/StorageRecordingTenancyStorageOperations.js";
import { Logger } from "~/features/logger/index.js";

class TenancyStorageOperationsProviderImpl implements TenancyStorageOperationsProvider.Interface {
    constructor(
        private readonly tenancyFactory: TenancyStorageOperationsFactory.Interface | undefined,
        private readonly coreFactory: ApiCoreStorageOperationsFactory.Interface | undefined,
        private readonly tenantStorages: TenantStorages.Interface,
        private readonly logger: Logger.Interface | undefined
    ) {}

    create(): TenancyStorageOperations {
        const storage = this.createStorage();
        // Without a main storage, no storage is known to hold a tenant whose record names none: the
        // record stays as it is, and entering the tenant's scope fails.
        const unrecordedStorage = this.tenantStorages.forUnrecordedTenants();
        if (!unrecordedStorage) {
            return storage;
        }
        return new StorageRecordingTenancyStorageOperations({
            storage,
            unrecordedStorage,
            logger: this.logger
        });
    }

    private createStorage(): TenancyStorageOperations {
        if (this.tenancyFactory) {
            return this.tenancyFactory.create();
        }
        if (this.coreFactory) {
            // The tenant registry is tenant-neutral: it reads and writes the tenant records of
            // any tenant, so it gets no scope tenant.
            return this.coreFactory.create({ scopeTenant: tenantNeutralScopeTenant })
                .tenancyStorageOperations;
        }
        throw new MissingTenancyStorageOperationsError();
    }
}

export const DefaultTenancyStorageOperationsProvider = createImplementation({
    abstraction: TenancyStorageOperationsProvider,
    implementation: TenancyStorageOperationsProviderImpl,
    dependencies: [
        [TenancyStorageOperationsFactory, { optional: true }],
        [ApiCoreStorageOperationsFactory, { optional: true }],
        TenantStorages,
        [Logger, { optional: true }]
    ]
});
