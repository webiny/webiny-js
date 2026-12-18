import { Result } from "@webiny/feature/api";
import { mdbid } from "@webiny/utils";
import { GetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { FileMimeType } from "~/domain/file/FileMimeType.js";
import { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { FileUrlPrefixProvider } from "~/features/file/FileUrlGenerator/abstractions.js";
import { UserUploadDeliveryMetadata } from "~/features/userUpload/DeliveryMetadata/abstractions.js";
import type { FileData } from "~/features/upload/types.js";
import { CopyUserUploadFromTenantUseCase as Abstraction } from "./abstractions.js";

class CopyUserUploadFromTenantUseCaseImpl implements Abstraction.Interface {
    constructor(
        private storage: FileContentsStorage.Interface,
        private deliveryMetadata: UserUploadDeliveryMetadata.Interface,
        private urlPrefix: FileUrlPrefixProvider.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(input: Abstraction.Input): Abstraction.Return {
        if (!UserUploadFolder.isPermanentKeyFor(input.key, input.purpose)) {
            return Result.fail(new UserUploadNotFoundError(input.key));
        }

        const stored = await this.deliveryMetadata.isStoredFor(input.key);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        if (stored.value) {
            return this.toPermanentUpload(input.key);
        }

        const source = await this.deliveryMetadata.findTenantOf(input.key);
        if (source.isFail()) {
            return Result.fail(source.error);
        }
        if (!source.value) {
            return Result.fail(new UserUploadNotFoundError(input.key));
        }

        const read = await this.readIn(source.value, input.key);
        if (read.isFail()) {
            return Result.fail(read.error);
        }
        const copy = UserUploadFolder.copyKeyFor(input.key, mdbid());
        if (!read.value || !copy) {
            return Result.fail(new UserUploadNotFoundError(input.key));
        }

        const contents = read.value;
        const type = FileMimeType.fromName(copy.name).toString();
        const put = await this.storage.put({ key: copy.key, contents, contentType: type });
        // The id is new, so something already under the key is a storage fault.
        if (put.isFail()) {
            return Result.fail(FilePersistenceError.fromUnknown(put.error));
        }

        const file: FileData = {
            id: copy.id,
            key: copy.key,
            name: copy.name,
            type,
            size: contents.byteLength
        };
        const written = await this.deliveryMetadata.write(file);
        if (written.isFail()) {
            return Result.fail(written.error);
        }

        return this.toPermanentUpload(copy.key);
    }

    // Storage reads the current tenant's files, so the source tenant's bytes are read in its scope.
    private async readIn(
        tenantId: string,
        key: string
    ): Promise<Result<Buffer | null, Abstraction.Error>> {
        const tenant = await this.getTenantById.execute(tenantId);
        if (tenant.isFail()) {
            if (tenant.error.type === "NOT_FOUND") {
                return Result.fail(new UserUploadNotFoundError(key));
            }
            return Result.fail(new FilePersistenceError(tenant.error.cause));
        }

        try {
            return await this.tenantScopes.withTenant(tenant.value, scope => {
                return scope.resolve(FileContentsStorage).read(key);
            });
        } catch (error) {
            return Result.fail(FilePersistenceError.fromUnknown(error));
        }
    }

    private async toPermanentUpload(key: string): Abstraction.Return {
        const prefix = await this.urlPrefix.getPrefix();
        return Result.ok({ key, url: prefix + key });
    }
}

export const CopyUserUploadFromTenantUseCaseImplementation = Abstraction.createImplementation({
    implementation: CopyUserUploadFromTenantUseCaseImpl,
    dependencies: [
        FileContentsStorage,
        UserUploadDeliveryMetadata,
        FileUrlPrefixProvider,
        GetTenantByIdUseCase,
        TenantScopes
    ]
});
