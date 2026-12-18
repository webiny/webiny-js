import type { S3 } from "@webiny/aws-sdk/client-s3/index.js";
import { Result } from "@webiny/feature/api";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { FileContentsStorage } from "@webiny/api-file-manager/features/file/FileContentsStorage/index.js";
import type { FolderPrefix } from "@webiny/api-file-manager/domain/file/FolderPrefix.js";
import {
    FileAlreadyExistsError,
    FilePersistenceError
} from "@webiny/api-file-manager/domain/file/errors.js";
import { S3Client, S3Bucket } from "~/assetDelivery/abstractions.js";

// How many of the keys `deletePrefix` could not delete its error lists.
const MAX_REPORTED_FAILURES = 10;

/**
 * S3 refuses a conditional write (`IfNoneMatch: "*"`) with 412 when the key already exists, and
 * with 409 when another conditional write to the same key is still in progress.
 */
const isKeyTakenError = (error: unknown): boolean => {
    const s3Error = error as { name?: string; $metadata?: { httpStatusCode?: number } };
    return (
        s3Error?.$metadata?.httpStatusCode === 412 ||
        s3Error?.name === "PreconditionFailed" ||
        s3Error?.name === "ConditionalRequestConflict"
    );
};

// `HeadObject` has no body, so a missing key comes back as a bare 404.
const isNotFoundError = (error: unknown): boolean => {
    const s3Error = error as { name?: string; $metadata?: { httpStatusCode?: number } };
    return s3Error?.$metadata?.httpStatusCode === 404 || s3Error?.name === "NotFound";
};

/*
 * `GetObject` answers a missing key with `NoSuchKey` and a 404. A missing bucket is a 404 as well,
 * named `NoSuchBucket`, and is a storage error, so a bare 404 counts only when it has no name.
 */
const isNoSuchKeyError = (error: unknown): boolean => {
    const s3Error = error as { name?: string; $metadata?: { httpStatusCode?: number } };
    if (s3Error?.name) {
        return s3Error.name === "NoSuchKey";
    }
    return s3Error?.$metadata?.httpStatusCode === 404;
};

const toPersistenceError = (error: unknown) => {
    return new FilePersistenceError(error instanceof Error ? error : new Error(String(error)));
};

class S3FileContentsStorageImpl implements FileContentsStorage.Interface {
    constructor(
        private tenantContext: TenantContext.Interface,
        private s3: S3,
        private bucket: string
    ) {}

    async put(
        input: FileContentsStorage.PutInput
    ): Promise<Result<void, FileContentsStorage.PutError>> {
        try {
            await this.s3.putObject({
                Bucket: this.bucket,
                Key: this.toObjectKey(input.key),
                Body: input.contents,
                ContentType: input.contentType,
                ContentLength: input.contents.byteLength,
                IfNoneMatch: "*"
            });
            return Result.ok();
        } catch (error) {
            if (isKeyTakenError(error)) {
                return Result.fail(new FileAlreadyExistsError({ key: input.key }));
            }
            return Result.fail(toPersistenceError(error));
        }
    }

    async delete(key: string): Promise<Result<void, FileContentsStorage.DeleteError>> {
        try {
            await this.s3.deleteObject({
                Bucket: this.bucket,
                Key: this.toObjectKey(key)
            });
            return Result.ok();
        } catch (error) {
            return Result.fail(toPersistenceError(error));
        }
    }

    async deletePrefix(
        prefix: FolderPrefix
    ): Promise<Result<void, FileContentsStorage.DeleteError>> {
        const objectPrefix = this.toObjectKey(prefix.toString());
        /*
         * A key S3 could not delete doesn't stop the pages after it: the folder is deleted as far
         * as S3 allows, and every key that is left is reported once the last page is done.
         */
        const failures: string[] = [];
        try {
            let continuationToken: string | undefined;
            do {
                // oxlint-disable-next-line no-await-in-loop -- one page at a time.
                const page = await this.s3.listObjectsV2({
                    Bucket: this.bucket,
                    Prefix: objectPrefix,
                    ContinuationToken: continuationToken
                });
                const objects = (page.Contents ?? []).map(object => ({ Key: object.Key }));
                // A page holds at most 1000 keys, which is also what DeleteObjects takes.
                if (objects.length > 0) {
                    // oxlint-disable-next-line no-await-in-loop -- one page at a time.
                    const deleted = await this.s3.deleteObjects({
                        Bucket: this.bucket,
                        Delete: { Objects: objects, Quiet: true }
                    });
                    for (const failed of deleted.Errors ?? []) {
                        failures.push(`"${failed.Key}": ${failed.Message}`);
                    }
                }
                continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
            } while (continuationToken);
        } catch (error) {
            const persistenceError = toPersistenceError(error);
            return Result.fail(persistenceError);
        }

        if (failures.length > 0) {
            // The first few are enough to tell why; a stuck folder may hold thousands.
            const listed = failures.slice(0, MAX_REPORTED_FAILURES).join(", ");
            const error = new Error(`Could not delete ${failures.length} object(s): ${listed}`);
            const persistenceError = toPersistenceError(error);
            return Result.fail(persistenceError);
        }
        return Result.ok();
    }

    async stat(
        key: string
    ): Promise<Result<FileContentsStorage.Stat | null, FileContentsStorage.StatError>> {
        try {
            const head = await this.s3.headObject({
                Bucket: this.bucket,
                Key: this.toObjectKey(key)
            });
            return Result.ok({
                size: head.ContentLength ?? 0,
                contentType: head.ContentType ?? null
            });
        } catch (error) {
            if (isNotFoundError(error)) {
                return Result.ok(null);
            }
            return Result.fail(toPersistenceError(error));
        }
    }

    async read(key: string): Promise<Result<Buffer | null, FileContentsStorage.ReadError>> {
        try {
            const object = await this.s3.getObject({
                Bucket: this.bucket,
                Key: this.toObjectKey(key)
            });
            if (!object.Body) {
                return Result.ok(null);
            }
            const bytes = await object.Body.transformToByteArray();
            const contents = Buffer.from(bytes);
            return Result.ok(contents);
        } catch (error) {
            if (isNoSuchKeyError(error)) {
                return Result.ok(null);
            }
            const persistenceError = toPersistenceError(error);
            return Result.fail(persistenceError);
        }
    }

    private toObjectKey(key: string): string {
        return `tenants/${this.tenantContext.getTenant().id}/files/${key}`;
    }
}

export const S3FileContentsStorage = FileContentsStorage.createImplementation({
    implementation: S3FileContentsStorageImpl,
    dependencies: [TenantContext, S3Client, S3Bucket]
});
