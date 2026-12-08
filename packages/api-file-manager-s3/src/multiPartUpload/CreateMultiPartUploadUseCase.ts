import type { S3 } from "@webiny/aws-sdk/client-s3/index.js";
import { getSignedUrl } from "@webiny/aws-sdk/client-s3/index.js";
import { UploadPartCommand } from "@webiny/aws-sdk/client-s3/index.js";
import type { FileData } from "~/types.js";
import { getFileStorageKey } from "~/utils/getFileStorageKey.js";
import { ensureNewFileId } from "~/utils/ensureNewFileId.js";

interface CreateMultiPartUploadParams {
    file: FileData;
    numberOfParts: number;
    tenantId: string;
    /**
     * The file id, when it was provided by the client (not generated on the server).
     */
    clientId?: string;
}

export class CreateMultiPartUploadUseCase {
    private readonly s3: S3;
    private readonly bucket: string;

    constructor(bucket: string, s3Client: S3) {
        this.bucket = bucket;
        this.s3 = s3Client;
    }

    async execute({ file, numberOfParts, tenantId, clientId }: CreateMultiPartUploadParams) {
        await ensureNewFileId({ s3: this.s3, bucket: this.bucket, file, tenantId, clientId });

        const s3Params = { Bucket: this.bucket, Key: getFileStorageKey(tenantId, file.key) };

        const { UploadId } = await this.s3.createMultipartUpload(s3Params);

        const parts = await Promise.all(
            Array.from({ length: numberOfParts }).map((_, index) => {
                return getSignedUrl(
                    this.s3,
                    new UploadPartCommand({ ...s3Params, UploadId, PartNumber: index + 1 }),
                    {
                        // URL expires after 24 hours.
                        expiresIn: 86400
                    }
                ).then(url => ({
                    url,
                    partNumber: index + 1
                }));
            })
        );

        return {
            file,
            uploadId: UploadId,
            parts
        };
    }
}
