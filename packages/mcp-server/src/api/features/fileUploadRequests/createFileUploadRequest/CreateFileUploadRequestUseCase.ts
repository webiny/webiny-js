import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import { CreateFileUploadRequestRepository } from "./abstractions.js";
import { CreateFileUploadRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class CreateFileUploadRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(request: FileUploadRequest): Promise<Result<void, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every upload request lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(CreateFileUploadRequestRepository).execute(request);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(FileUploadRequestPersistenceError.from(error));
        }
    }
}

export const CreateFileUploadRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateFileUploadRequestUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
