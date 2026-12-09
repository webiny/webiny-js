import type { S3 } from "@webiny/aws-sdk/client-s3/index.js";
import type { PresignedPostOptions } from "@webiny/aws-sdk/client-s3/index.js";
import { createPresignedPost } from "@webiny/aws-sdk/client-s3/index.js";
import { validation } from "@webiny/validation";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GetUploadPayloadUseCase as Abstraction } from "@webiny/api-file-manager/features/upload/GetUploadPayload/index.js";
import type { FileData } from "@webiny/api-file-manager/features/upload/types.js";
import type { UploadPayloadResponse } from "@webiny/api-file-manager/features/upload/types.js";
import type { FileManagerSettings } from "@webiny/api-file-manager/domain/settings/types.js";
import { S3Client } from "~/assetDelivery/abstractions.js";
import { S3Bucket } from "~/assetDelivery/abstractions.js";
import { getFileStorageKey } from "~/utils/getFileStorageKey.js";
import { ensureNewFileId } from "~/utils/ensureNewFileId.js";

const UPLOAD_MAX_FILE_SIZE_DEFAULT = 1099511627776; // 1TB.
const DEFAULT_EXPIRES_IN = 60;

const sanitizeFileSizeValue = (value: number, defaultValue: number): number => {
    try {
        validation.validateSync(value, "required,numeric,gte:0");
        return value;
    } catch {
        return defaultValue;
    }
};

/**
 * A presigned POST for one file. It is valid for the file's key only, for a size within the upload
 * limits of the settings it is given, and for `expiresIn` seconds (a minute by default).
 */
class GetUploadPayloadUseCaseImpl implements Abstraction.Interface {
    constructor(
        private readonly tenantContext: TenantContext.Interface,
        private readonly s3: S3,
        private readonly bucket: string
    ) {}

    async execute(
        file: FileData,
        settings: FileManagerSettings,
        options: Abstraction.Options = {}
    ): Promise<UploadPayloadResponse> {
        const uploadMinFileSize = sanitizeFileSizeValue(settings.uploadMinFileSize, 0);
        const uploadMaxFileSize = sanitizeFileSizeValue(
            settings.uploadMaxFileSize,
            UPLOAD_MAX_FILE_SIZE_DEFAULT
        );

        const tenant = this.tenantContext.getTenant();
        await ensureNewFileId({
            s3: this.s3,
            bucket: this.bucket,
            file,
            tenantId: tenant.id,
            clientId: options.clientId
        });

        const storageKey = getFileStorageKey(tenant.id, file.key);
        const conditions: PresignedPostOptions["Conditions"] = [
            ["content-length-range", uploadMinFileSize, uploadMaxFileSize]
        ];

        const payload = await createPresignedPost(this.s3, {
            Key: storageKey,
            Expires: options.expiresIn ?? DEFAULT_EXPIRES_IN,
            Bucket: this.bucket,
            Conditions: conditions,
            Fields: {
                "Content-Type": file.type
            }
        });

        return {
            data: payload as unknown as Record<string, unknown>,
            file
        };
    }
}

export const GetUploadPayloadUseCase = Abstraction.createImplementation({
    implementation: GetUploadPayloadUseCaseImpl,
    dependencies: [TenantContext, S3Client, S3Bucket]
});
