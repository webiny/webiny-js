import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import type { File } from "@webiny/api-file-manager/domain/file/types.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { FileNotAuthorizedError } from "@webiny/api-file-manager/domain/file/errors.js";
import { FileDeliveryMetadata } from "@webiny/api-file-manager/domain/file/FileDeliveryMetadata.js";
import type { FileDeliveryMetadataDto } from "@webiny/api-file-manager/domain/file/FileDeliveryMetadata.js";

export class MetadataWriter {
    constructor(
        private tenantContext: TenantContext.Interface,
        private keyValueStore: GlobalKeyValueStore.Interface
    ) {}

    async write(files: File[]) {
        // Each file is written once, in parallel. A failed write is logged, not retried.
        const writers = files.map(async file => {
            const tenant = this.tenantContext.getTenant();
            const metadata = FileDeliveryMetadata.for(file, tenant.id);
            const key = metadata.storeKey;

            // Security: metadata is global and keyed only by file id. Never overwrite
            // metadata that belongs to a file in another tenant.
            const existing = await this.keyValueStore.get<FileDeliveryMetadataDto>(key);
            if (existing.isOk() && existing.value?.tenant && existing.value.tenant !== tenant.id) {
                throw new FileNotAuthorizedError();
            }

            // Check the result: the KV store returns a failed Result (it does not throw), so an
            // ignored failure here would silently break asset delivery (missing metadata → 404).
            const stored = metadata.toStored();
            const result = await this.keyValueStore.set(key, stored);
            if (result.isFail()) {
                console.error(
                    `[FileManagerS3] Failed to write delivery metadata "${key}":`,
                    result.error
                );
            }
        });

        await Promise.all(writers);
    }
}
