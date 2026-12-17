import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { MetadataWriter as MetadataWriterAbstraction } from "./abstractions.js";
import { FileNotAuthorizedError } from "~/domain/file/errors.js";
import { FileDeliveryMetadata } from "~/domain/file/FileDeliveryMetadata.js";

class MetadataWriterImpl implements MetadataWriterAbstraction.Interface {
    private readonly tenantContext: TenantContext.Interface;
    private readonly keyValueStore: GlobalKeyValueStore.Interface;

    public constructor(
        tenantContext: TenantContext.Interface,
        keyValueStore: GlobalKeyValueStore.Interface
    ) {
        this.tenantContext = tenantContext;
        this.keyValueStore = keyValueStore;
    }

    public async write(files: MetadataWriterAbstraction.File[]) {
        const writers = files.map(async file => {
            const tenant = this.tenantContext.getTenant();
            const metadata = FileDeliveryMetadata.for(file, tenant.id);
            const key = metadata.storeKey;

            // Security: metadata is global and keyed only by file id. Never overwrite
            // metadata that belongs to a file in another tenant.
            const existing = await this.keyValueStore.get<{ tenant?: string }>(key);
            if (
                existing.isOk() &&
                existing.value?.tenant &&
                existing.value.tenant !== metadata.tenant
            ) {
                throw new FileNotAuthorizedError();
            }

            const stored = metadata.toStored();
            await this.keyValueStore.set(key, stored);
        });

        await Promise.all(writers);
    }
}

export const MetadataWriter = MetadataWriterAbstraction.createImplementation({
    implementation: MetadataWriterImpl,
    dependencies: [TenantContext, GlobalKeyValueStore]
});
