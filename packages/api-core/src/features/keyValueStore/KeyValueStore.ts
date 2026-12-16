import { Result } from "@webiny/feature/api";
import { KeyValueStore as ServiceAbstraction } from "./abstractions.js";
import { KeyValueStoreRepository } from "./abstractions.js";
import type { IKeyValueSetOptions } from "./abstractions.js";
import type { IKeyValueStoreGetOptions } from "./abstractions.js";
import type { IKeyValueDeleteOptions } from "./abstractions.js";
import type { IKeyValueListParams } from "./abstractions.js";
import { TenantContext } from "~/features/tenancy/TenantContext/index.js";

/**
 * The tenant's own key-value store: the scope's storage, under the tenant's id. Unlike the global
 * store (root's data, on root's storage), it lives on the tenant's storage.
 */
class KeyValueStoreImpl implements ServiceAbstraction.Interface {
    constructor(
        private tenantContext: TenantContext.Interface,
        private repository: KeyValueStoreRepository.Interface
    ) {}

    async get<T = unknown>(
        key: string,
        options?: IKeyValueStoreGetOptions
    ): Promise<Result<T, ServiceAbstraction.Error>> {
        return this.repository.get<T>(key, this.scope(), options);
    }

    async set(
        key: string,
        value: any,
        options?: IKeyValueSetOptions
    ): Promise<Result<void, ServiceAbstraction.Error>> {
        return this.repository.set(key, value, this.scope(), {
            expiresAt: options?.expiresAt,
            collection: options?.collection,
            condition: options?.condition
        });
    }

    async delete(
        key: string,
        options?: IKeyValueDeleteOptions
    ): Promise<Result<void, ServiceAbstraction.Error>> {
        return this.repository.delete(key, this.scope(), { condition: options?.condition });
    }

    async list<T = unknown>(
        params: IKeyValueListParams
    ): Promise<Result<ServiceAbstraction.ListResult<T>, ServiceAbstraction.Error>> {
        return this.repository.list<T>(this.scope(), params);
    }

    private scope(): string {
        return this.tenantContext.getTenant().id;
    }
}

export const KeyValueStore = ServiceAbstraction.createImplementation({
    implementation: KeyValueStoreImpl,
    dependencies: [TenantContext, KeyValueStoreRepository]
});
