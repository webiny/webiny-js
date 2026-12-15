import { Result } from "@webiny/feature/api";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import type { FileData } from "~/features/upload/types.js";
import { UserUploadDeliveryMetadata as Abstraction } from "./abstractions.js";

const keyOf = (fileId: string) => `FileManager/File/${fileId}/Metadata`;

const toPersistenceError = (error: unknown) => {
    return new FilePersistenceError(error instanceof Error ? error : new Error(String(error)));
};

/*
 * The record has the shape File Manager's `MetadataWriter` writes, because the same asset
 * resolvers read it. The file id is a fresh `mdbid()`, so it never belongs to another tenant.
 */
class UserUploadDeliveryMetadataImpl implements Abstraction.Interface {
    constructor(
        private tenantContext: TenantContext.Interface,
        private keyValueStore: GlobalKeyValueStore.Interface
    ) {}

    async write(file: FileData): Promise<Result<void, FilePersistenceError>> {
        const tenant = this.tenantContext.getTenant();
        const metadata = {
            id: file.id,
            bucketKey: `tenants/${tenant.id}/files/${file.key}`,
            tenant: tenant.id,
            size: file.size,
            contentType: file.type
        };
        const result = await this.keyValueStore.set(keyOf(file.id), metadata);
        if (result.isFail()) {
            return Result.fail(toPersistenceError(result.error));
        }
        return Result.ok();
    }

    async delete(fileId: string): Promise<Result<void, FilePersistenceError>> {
        const result = await this.keyValueStore.delete(keyOf(fileId));
        if (result.isFail()) {
            return Result.fail(toPersistenceError(result.error));
        }
        return Result.ok();
    }
}

export const UserUploadDeliveryMetadataImplementation = Abstraction.createImplementation({
    implementation: UserUploadDeliveryMetadataImpl,
    dependencies: [TenantContext, GlobalKeyValueStore]
});
