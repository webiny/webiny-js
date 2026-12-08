import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FileUploadRequestNotFoundError } from "~/api/domain/errors.js";
import { GetFileUploadRequestUseCase } from "~/api/features/fileUploadRequests/getFileUploadRequest/index.js";
import { OpenFileUploadRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class OpenFileUploadRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private getRequest: GetFileUploadRequestUseCase.Interface
    ) {}

    async execute(id: string) {
        const identity = this.identityContext.getIdentity();
        if (!identity || identity.isAnonymous()) {
            return Result.fail(new FileUploadRequestNotFoundError(id));
        }

        const found = await this.getRequest.execute(id);
        if (found.isFail()) {
            return Result.fail(found.error);
        }
        // A request made of someone else is as good as none.
        if (!found.value || !found.value.isFor(identity.id)) {
            return Result.fail(new FileUploadRequestNotFoundError(id));
        }
        return Result.ok(found.value.toPersonView(Date.now()));
    }
}

export const OpenFileUploadRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: OpenFileUploadRequestUseCaseImpl,
    dependencies: [IdentityContext, GetFileUploadRequestUseCase]
});
