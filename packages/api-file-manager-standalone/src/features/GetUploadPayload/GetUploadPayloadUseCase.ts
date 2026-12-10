import { validation } from "@webiny/validation";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GetUploadPayloadUseCase as GetUploadPayloadUseCaseAbstraction } from "@webiny/api-file-manager/features/upload/GetUploadPayload/index.js";
import type { FileData } from "@webiny/api-file-manager/features/upload/types.js";
import type { UploadPayloadResponse } from "@webiny/api-file-manager/features/upload/types.js";
import type { FileManagerSettings } from "@webiny/api-file-manager/domain/settings/types.js";
import { createUploadToken } from "~/utils/uploadToken.js";
import { toTenantFileKey } from "~/utils/toTenantFileKey.js";
import { FileManagerStandaloneConfig } from "~/features/FileManagerStandaloneConfig/abstractions.js";
import { PublicUrls } from "@webiny/api-core/features/publicUrls/index.js";
import { ObjectStorage } from "@webiny/api-object-storage";
import { ensureNewFileId } from "~/utils/ensureNewFileId.js";

const UPLOAD_MAX_FILE_SIZE_DEFAULT = 1099511627776; /* 1TB */
const DEFAULT_EXPIRES_IN = 60;

const sanitizeFileSizeValue = (value: number, defaultValue: number): number => {
    try {
        validation.validateSync(value, "required,numeric,gte:0");
        return value;
    } catch {
        return defaultValue;
    }
};

class GetUploadPayloadUseCaseImpl implements GetUploadPayloadUseCaseAbstraction.Interface {
    public constructor(
        private readonly tenantContext: TenantContext.Interface,
        private readonly config: FileManagerStandaloneConfig.Interface,
        private readonly publicUrls: PublicUrls.Interface,
        private readonly objectStorage: ObjectStorage.Interface
    ) {}

    public async execute(
        file: FileData,
        settings: FileManagerSettings,
        options: GetUploadPayloadUseCaseAbstraction.Options = {}
    ): Promise<UploadPayloadResponse> {
        const uploadMinFileSize = sanitizeFileSizeValue(settings.uploadMinFileSize, 0);
        const uploadMaxFileSize = sanitizeFileSizeValue(
            settings.uploadMaxFileSize,
            UPLOAD_MAX_FILE_SIZE_DEFAULT
        );

        const tenant = this.tenantContext.getTenant();
        await ensureNewFileId({
            objectStorage: this.objectStorage,
            file,
            tenantId: tenant.id,
            clientId: options.clientId
        });

        const storageKey = toTenantFileKey(tenant.id, file.key);
        const secret = this.config.uploadSecret;
        const expiresIn = options.expiresIn ?? DEFAULT_EXPIRES_IN;
        const expiresAt = Date.now() + expiresIn * 1000;

        const token = createUploadToken(
            {
                key: storageKey,
                tenantId: tenant.id,
                expiresAt,
                uploadMinFileSize,
                uploadMaxFileSize
            },
            secret
        );

        const apiUrl = await this.publicUrls.getApiUrl();

        const data = {
            url: apiUrl.join("/webiny-file-upload"),
            fields: {
                key: storageKey,
                token
            }
        };

        return {
            data: data as unknown as Record<string, unknown>,
            file
        };
    }
}

export const GetUploadPayloadUseCase = GetUploadPayloadUseCaseAbstraction.createImplementation({
    implementation: GetUploadPayloadUseCaseImpl,
    dependencies: [TenantContext, FileManagerStandaloneConfig, PublicUrls, ObjectStorage]
});
