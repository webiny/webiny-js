import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { FileUploadRequestClosedError } from "~/api/domain/errors.js";
import { FileUploadRequestFileError } from "~/api/domain/errors.js";
import { FileUploadRequestNotFoundError } from "~/api/domain/errors.js";
import { FileUploadRequestTenantError } from "~/api/domain/errors.js";
import { GetFileUploadRequestUseCase } from "~/api/features/fileUploadRequests/getFileUploadRequest/index.js";
import { UpdateFileUploadRequestUseCase } from "~/api/features/fileUploadRequests/updateFileUploadRequest/index.js";
import { CompleteFileUploadRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class CompleteFileUploadRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantContext: TenantContext.Interface,
        private getRequest: GetFileUploadRequestUseCase.Interface,
        private updateRequest: UpdateFileUploadRequestUseCase.Interface,
        private getFile: GetFileUseCase.Interface
    ) {}

    async execute(id: string, fileId: string) {
        const identity = this.identityContext.getIdentity();
        if (!identity || identity.isAnonymous()) {
            return Result.fail(new FileUploadRequestNotFoundError(id));
        }

        const found = await this.getRequest.execute(id);
        if (found.isFail()) {
            return Result.fail(found.error);
        }
        const request = found.value;
        if (!request || !request.isFor(identity.id)) {
            return Result.fail(new FileUploadRequestNotFoundError(id));
        }
        if (request.tenant !== this.tenantContext.getTenant().id) {
            return Result.fail(new FileUploadRequestTenantError(id, request.tenant));
        }

        const now = Date.now();
        const progress = request.progressAt(now);
        if (progress !== "pending") {
            return Result.fail(new FileUploadRequestClosedError(id, progress));
        }

        // The file must be one the person can see here: the one they just uploaded.
        const file = await this.getFile.execute(fileId);
        if (file.isFail()) {
            return Result.fail(new FileUploadRequestFileError(id, fileId, file.error.message));
        }

        const completed = request.complete(file.value.id);
        const saved = await this.updateRequest.execute(completed);
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }
        return Result.ok(completed.toPersonView(now));
    }
}

export const CompleteFileUploadRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: CompleteFileUploadRequestUseCaseImpl,
    dependencies: [
        IdentityContext,
        TenantContext,
        GetFileUploadRequestUseCase,
        UpdateFileUploadRequestUseCase,
        GetFileUseCase
    ]
});
