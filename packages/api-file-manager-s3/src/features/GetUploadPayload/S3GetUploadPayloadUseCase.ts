import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GetUploadPayloadUseCase } from "@webiny/api-file-manager/features/upload/GetUploadPayload/index.js";
import type { FileData } from "@webiny/api-file-manager/features/upload/types.js";
import type { UploadPayloadResponse } from "@webiny/api-file-manager/features/upload/types.js";
import type { FileManagerSettings } from "@webiny/api-file-manager/domain/settings/types.js";
import { getPresignedPostPayload } from "~/utils/getPresignedPostPayload.js";

/**
 * The presigned S3 POST Admin's GraphQL hands out, for code that asks the use case instead: its
 * policy enforces the upload size settings and the file's content type.
 */
class S3GetUploadPayloadUseCaseImpl implements GetUploadPayloadUseCase.Interface {
    constructor(private tenantContext: TenantContext.Interface) {}

    async execute(
        file: FileData,
        settings: FileManagerSettings,
        options: GetUploadPayloadUseCase.Options = {}
    ): Promise<UploadPayloadResponse> {
        const payload = await getPresignedPostPayload(file, settings, this.tenantContext, options);
        const data: Record<string, unknown> = {
            url: payload.data.url,
            fields: payload.data.fields
        };
        return { data, file: payload.file };
    }
}

export const S3GetUploadPayloadUseCase = GetUploadPayloadUseCase.createImplementation({
    implementation: S3GetUploadPayloadUseCaseImpl,
    dependencies: [TenantContext]
});
