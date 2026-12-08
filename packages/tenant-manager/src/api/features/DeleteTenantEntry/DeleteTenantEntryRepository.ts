import { Result } from "@webiny/feature/api";
import { EntryId } from "@webiny/api-headless-cms/domain/contentEntry/EntryId.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/abstractions.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { DeleteTenantEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import { TenantHasChildrenError } from "../../domain/errors.js";
import { TenantModelNotFoundError } from "../../domain/errors.js";
import { TenantNotChildError } from "../../domain/errors.js";
import { TenantNotFoundError } from "../../domain/errors.js";
import { TenantPersistenceError } from "../../domain/errors.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

/* A refusal from the entry's delete handlers is returned as is; anything else is a persistence error. */
const toRepositoryError = (error: Error): RepositoryAbstraction.Error => {
    if (
        error instanceof TenantHasChildrenError ||
        error instanceof TenantNotChildError ||
        error instanceof TenantNotFoundError ||
        error instanceof NotAuthorizedError
    ) {
        return error;
    }
    return new TenantPersistenceError(error);
};

/**
 * Deletes the tenant's entry from the CMS of the scope it's resolved in. The entry's delete
 * handlers there refuse a tenant with sub-tenants, and delete the tenant.
 */
class DeleteTenantEntryRepository implements RepositoryAbstraction.Interface {
    constructor(
        private getModelUseCase: GetModelUseCase.Interface,
        private deleteEntryUseCase: DeleteEntryUseCase.Interface
    ) {}

    async execute(tenantId: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelUseCase.execute(TENANT_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(new TenantModelNotFoundError());
            }

            const result = await this.deleteEntryUseCase.execute(
                modelResult.value,
                EntryId.from(tenantId).id,
                { permanently: true }
            );
            if (result.isFail()) {
                return Result.fail(toRepositoryError(result.error));
            }
            return Result.ok();
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }
}

export default RepositoryAbstraction.createImplementation({
    implementation: DeleteTenantEntryRepository,
    dependencies: [GetModelUseCase, DeleteEntryUseCase]
});
