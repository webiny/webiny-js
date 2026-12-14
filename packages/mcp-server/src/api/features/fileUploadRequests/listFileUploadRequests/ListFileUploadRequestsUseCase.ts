import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import { ListFileUploadRequestsRepository } from "./abstractions.js";
import { ListFileUploadRequestsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListFileUploadRequestsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(
        identityId: string
    ): Promise<Result<FileUploadRequest[], UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every upload request lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(ListFileUploadRequestsRepository).execute(identityId);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(FileUploadRequestPersistenceError.from(error));
        }
    }
}

export const ListFileUploadRequestsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListFileUploadRequestsUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
