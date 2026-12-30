import { Result } from "@webiny/feature/api";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { FileDeliveryMetadata } from "~/domain/file/FileDeliveryMetadata.js";
import type { FileDeliveryMetadataDto } from "~/domain/file/FileDeliveryMetadata.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import type { FileData } from "~/features/upload/types.js";
import { UserUploadDeliveryMetadata as Abstraction } from "./abstractions.js";

class UserUploadDeliveryMetadataImpl implements Abstraction.Interface {
    constructor(
        private tenantContext: TenantContext.Interface,
        private keyValueStore: GlobalKeyValueStore.Interface
    ) {}

    async write(file: FileData): Promise<Result<void, FilePersistenceError>> {
        const tenant = this.tenantContext.getTenant();
        const metadata = FileDeliveryMetadata.forUserUpload(file, tenant.id);

        // The store is global and keyed only by file id. Never overwrite another tenant's record.
        const existing = await this.keyValueStore.get<FileDeliveryMetadataDto>(metadata.storeKey);
        if (existing.isOk() && existing.value?.tenant && existing.value.tenant !== tenant.id) {
            const cause = new Error(`File "${file.id}" belongs to another tenant.`);
            const error = new FilePersistenceError(cause);
            return Result.fail(error);
        }

        const stored = metadata.toStored();
        const result = await this.keyValueStore.set(metadata.storeKey, stored);
        if (result.isFail()) {
            const error = FilePersistenceError.fromUnknown(result.error);
            return Result.fail(error);
        }
        return Result.ok();
    }

    async isStoredFor(key: string): Promise<Result<boolean, FilePersistenceError>> {
        const metadata = await this.read(key);
        if (!metadata) {
            return Result.ok(false);
        }
        const tenant = this.tenantContext.getTenant();
        return Result.ok(metadata.isFor(key, tenant.id));
    }

    async findTenantOf(key: string): Promise<Result<string | null, FilePersistenceError>> {
        const metadata = await this.read(key);
        if (!metadata || !metadata.isFor(key, metadata.tenant)) {
            return Result.ok(null);
        }
        return Result.ok(metadata.tenant);
    }

    private async read(key: string): Promise<FileDeliveryMetadata | null> {
        const fileId = UserUploadFolder.permanentFileId(key);
        if (!fileId) {
            return null;
        }
        const storeKey = FileDeliveryMetadata.storeKey(fileId);
        const result = await this.keyValueStore.get<FileDeliveryMetadataDto>(storeKey);
        if (result.isFail() || !result.value) {
            return null;
        }
        return FileDeliveryMetadata.fromStored(result.value);
    }

    async delete(fileId: string): Promise<Result<void, FilePersistenceError>> {
        const storeKey = FileDeliveryMetadata.storeKey(fileId);
        const result = await this.keyValueStore.delete(storeKey);
        if (result.isFail()) {
            const error = FilePersistenceError.fromUnknown(result.error);
            return Result.fail(error);
        }
        return Result.ok();
    }
}

export const UserUploadDeliveryMetadataImplementation = Abstraction.createImplementation({
    implementation: UserUploadDeliveryMetadataImpl,
    dependencies: [TenantContext, GlobalKeyValueStore]
});
