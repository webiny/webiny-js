import { Result } from "@webiny/feature/api";
import type { S3 } from "@webiny/aws-sdk/client-s3/index.js";
import { S3Client } from "~/assetDelivery/abstractions.js";
import { S3Bucket } from "~/assetDelivery/abstractions.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { GetFileContentsByIdUseCase } from "@webiny/api-file-manager/features/file/GetFileContentsById/index.js";
import type { FileContents } from "@webiny/api-file-manager/features/file/GetFileContentsById/index.js";
import { FileNotFoundError } from "@webiny/api-file-manager/domain/file/errors.js";
import { FilePersistenceError } from "@webiny/api-file-manager/domain/file/errors.js";
import { MetadataReader } from "~/features/WriteFileMetadata/MetadataReader.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";

class GetFileContentsByIdUseCaseImpl implements GetFileContentsByIdUseCase.Interface {
    private metadataReader: MetadataReader;

    constructor(
        keyValueStore: GlobalKeyValueStore.Interface,
        private readonly tenantContext: TenantContext.Interface,
        private readonly s3: S3,
        private readonly bucket: string
    ) {
        this.metadataReader = new MetadataReader(keyValueStore);
    }

    async execute(fileId: string): Promise<Result<FileContents, GetFileContentsByIdUseCase.Error>> {
        const metadata = await this.metadataReader.read(fileId);
        // Security: metadata is global; only serve files that belong to the current tenant.
        if (!metadata || metadata.tenant !== this.tenantContext.getTenant().id) {
            return Result.fail(new FileNotFoundError(fileId));
        }

        try {
            const response = await this.s3.getObject({
                Bucket: this.bucket,
                Key: metadata.bucketKey
            });

            if (!response.Body) {
                return Result.fail(new FileNotFoundError(fileId));
            }

            const buffer = Buffer.from(await response.Body.transformToByteArray());
            return Result.ok({ buffer, contentType: metadata.contentType });
        } catch (error) {
            return Result.fail(
                new FilePersistenceError(error instanceof Error ? error : new Error(String(error)))
            );
        }
    }
}

export const GetFileContentsByIdUseCaseImplementation =
    GetFileContentsByIdUseCase.createImplementation({
        implementation: GetFileContentsByIdUseCaseImpl,
        dependencies: [GlobalKeyValueStore, TenantContext, S3Client, S3Bucket]
    });
