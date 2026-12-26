import { Result } from "@webiny/feature/api";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { FileContentsStorage } from "@webiny/api-file-manager/features/file/FileContentsStorage/index.js";
import type { FolderPrefix } from "@webiny/api-file-manager/domain/file/FolderPrefix.js";
import { FileAlreadyExistsError } from "@webiny/api-file-manager/domain/file/errors.js";
import { FilePersistenceError } from "@webiny/api-file-manager/domain/file/errors.js";
import { ObjectStorage } from "@webiny/api-object-storage";
import { toTenantFileKey } from "~/utils/toTenantFileKey.js";

const toPersistenceError = (error: unknown) => {
    if (error instanceof Error) {
        return new FilePersistenceError(error);
    }
    const message = String(error);
    const wrapped = new Error(message);
    return new FilePersistenceError(wrapped);
};

class ObjectFileContentsStorageImpl implements FileContentsStorage.Interface {
    constructor(
        private readonly tenantContext: TenantContext.Interface,
        private readonly objectStorage: ObjectStorage.Interface
    ) {}

    async put(
        input: FileContentsStorage.PutInput
    ): Promise<Result<void, FileContentsStorage.PutError>> {
        try {
            const objectKey = this.toObjectKey(input.key);
            const stored = await this.objectStorage.putIfAbsent(objectKey, input.contents);
            if (!stored) {
                return Result.fail(new FileAlreadyExistsError({ key: input.key }));
            }
            return Result.ok();
        } catch (error) {
            const persistenceError = toPersistenceError(error);
            return Result.fail(persistenceError);
        }
    }

    async delete(key: string): Promise<Result<void, FileContentsStorage.DeleteError>> {
        try {
            const objectKey = this.toObjectKey(key);
            await this.objectStorage.delete(objectKey);
            return Result.ok();
        } catch (error) {
            const persistenceError = toPersistenceError(error);
            return Result.fail(persistenceError);
        }
    }

    async deletePrefix(
        prefix: FolderPrefix
    ): Promise<Result<void, FileContentsStorage.DeleteError>> {
        try {
            // The folder is checked as a key without its `/`: a key never ends in one.
            const folderKey = prefix.toFolderKey();
            const objectKey = this.toObjectKey(folderKey);
            await this.objectStorage.deletePrefix(`${objectKey}/`);
            return Result.ok();
        } catch (error) {
            const persistenceError = toPersistenceError(error);
            return Result.fail(persistenceError);
        }
    }

    /* Object storage keeps no content type, only the size. */
    async stat(
        key: string
    ): Promise<Result<FileContentsStorage.Stat | null, FileContentsStorage.StatError>> {
        try {
            const objectKey = this.toObjectKey(key);
            const size = await this.objectStorage.getSize(objectKey);
            if (size === null) {
                return Result.ok(null);
            }
            return Result.ok({ size, contentType: null });
        } catch (error) {
            const persistenceError = toPersistenceError(error);
            return Result.fail(persistenceError);
        }
    }

    async read(key: string): Promise<Result<Buffer | null, FileContentsStorage.ReadError>> {
        try {
            const objectKey = this.toObjectKey(key);
            const contents = await this.objectStorage.get(objectKey);
            return Result.ok(contents);
        } catch (error) {
            const persistenceError = toPersistenceError(error);
            return Result.fail(persistenceError);
        }
    }

    /* The key must stay inside the current tenant's files: anything else is refused. */
    private toObjectKey(key: string): string {
        const tenant = this.tenantContext.getTenant();
        return toTenantFileKey(tenant.id, key);
    }
}

export const ObjectFileContentsStorage = FileContentsStorage.createImplementation({
    implementation: ObjectFileContentsStorageImpl,
    dependencies: [TenantContext, ObjectStorage]
});
