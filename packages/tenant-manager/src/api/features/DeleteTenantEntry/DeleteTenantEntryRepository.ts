import { Result } from "@webiny/feature/api";
import { EntryId } from "@webiny/api-headless-cms/domain/contentEntry/EntryId.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/abstractions.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { DeleteTenantEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import { RootTenantCms } from "../RootTenantCms/abstractions.js";
import {
    TenantHasChildrenError,
    TenantModelNotFoundError,
    TenantNotChildError,
    TenantNotFoundError,
    TenantPersistenceError
} from "../../domain/errors.js";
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

/** Deletes the entry in root's CMS, where every tenant's entry is. */
class DeleteTenantEntryRepository implements RepositoryAbstraction.Interface {
    constructor(private rootTenantCms: RootTenantCms.Interface) {}

    async execute(tenantId: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            return await this.rootTenantCms.run(async scope => {
                const modelResult = await scope.resolve(GetModelUseCase).execute(TENANT_MODEL_ID);
                if (modelResult.isFail()) {
                    return Result.fail(new TenantModelNotFoundError());
                }

                /* The entry's delete handlers in root's scope refuse a tenant with sub-tenants,
                   and delete the tenant. */
                const result = await scope
                    .resolve(DeleteEntryUseCase)
                    .execute(modelResult.value, EntryId.from(tenantId).id, { permanently: true });
                if (result.isFail()) {
                    return Result.fail(toRepositoryError(result.error));
                }
                return Result.ok();
            });
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }
}

export default RepositoryAbstraction.createImplementation({
    implementation: DeleteTenantEntryRepository,
    dependencies: [RootTenantCms]
});
