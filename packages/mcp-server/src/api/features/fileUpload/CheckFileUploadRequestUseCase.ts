import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { OAuthActor } from "@webiny/oauth/api/index.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { FileUrlGenerator } from "@webiny/api-file-manager/features/file/FileUrlGenerator/abstractions.js";
import { FileSummary } from "@webiny/api-file-manager/domain/file/FileSummary.js";
import { FileUploadRequestFileError } from "~/api/domain/errors.js";
import { FileUploadRequestNotConnectedError } from "~/api/domain/errors.js";
import { FileUploadRequestNotFoundError } from "~/api/domain/errors.js";
import { FileUploadRequestTenantError } from "~/api/domain/errors.js";
import { GetFileUploadRequestUseCase } from "~/api/features/fileUploadRequests/getFileUploadRequest/index.js";
import { CheckFileUploadRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class CheckFileUploadRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantContext: TenantContext.Interface,
        private getRequest: GetFileUploadRequestUseCase.Interface,
        private getFile: GetFileUseCase.Interface,
        private urlGenerator: FileUrlGenerator.Interface
    ) {}

    async execute(id: string) {
        const identity = this.identityContext.getIdentity();
        const actor = OAuthActor.fromIdentity(identity);
        if (!actor) {
            return Result.fail(new FileUploadRequestNotConnectedError());
        }

        const found = await this.getRequest.execute(id);
        if (found.isFail()) {
            return Result.fail(found.error);
        }
        const request = found.value;
        // Another connection's request is as good as none.
        if (!request || !request.wasMadeBy(actor.grantId)) {
            return Result.fail(new FileUploadRequestNotFoundError(id));
        }
        // The file is in the request's tenant, and so is the call that reads it.
        if (request.tenant !== this.tenantContext.getTenant().id) {
            return Result.fail(new FileUploadRequestTenantError(id, request.tenant));
        }

        const status = request.progressAt(Date.now());
        const expiresAt = new Date(request.expiresAt);
        const check: UseCaseAbstraction.Output = {
            id: request.id,
            status,
            expiresAt: expiresAt.toISOString(),
            file: null
        };
        if (status !== "uploaded" || !request.fileId) {
            return Result.ok(check);
        }

        const file = await this.getFile.execute(request.fileId);
        if (file.isFail()) {
            return Result.fail(
                new FileUploadRequestFileError(id, request.fileId, file.error.message)
            );
        }
        const url = await this.urlGenerator.generateUrl(file.value);
        const summary = FileSummary.from(file.value, url);
        check.file = summary.toDto();
        return Result.ok(check);
    }
}

export const CheckFileUploadRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: CheckFileUploadRequestUseCaseImpl,
    dependencies: [
        IdentityContext,
        TenantContext,
        GetFileUploadRequestUseCase,
        GetFileUseCase,
        FileUrlGenerator
    ]
});
