import type { CmsModel } from "@webiny/app-headless-cms-common/types/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetFolderModelRepository } from "./abstractions.js";
import { FolderModelProvider as Provider } from "~/features/folders/abstractions.js";

class FolderModelProviderImpl implements Provider.Interface {
    constructor(private repository: GetFolderModelRepository.Interface) {}

    /**
     * Throws a `GatewayError` when the model can't be loaded: gateways call it inside
     * `unwrapGraphQLResponse`, so it rethrows what the model's gateway threw (the repository's
     * `DomainError` keeps it as `reason`).
     */
    async getModel(): Promise<CmsModel> {
        const result = await this.repository.load();
        if (result.isFail()) {
            throw GatewayError.from(result.error.reason ?? result.error);
        }

        const model = this.repository.getModel();
        if (!model) {
            throw new GatewayError({ message: "Unable to load the folder model." });
        }

        return model;
    }

    async getGraphQLSelection(): Promise<string> {
        const model = await this.getModel();

        const valuesBlock =
            model.valuesSelection && model.valuesSelection !== "_empty"
                ? model.valuesSelection
                : "";

        return /* GraphQL */ `
            {
                id
                createdOn
                createdBy {
                    id
                    displayName
                }
                savedOn
                savedBy {
                    id
                    displayName
                }
                modifiedOn
                modifiedBy {
                    id
                    displayName
                }
                permissions {
                    target
                    level
                    inheritedFrom
                    plugin
                }
                hasNonInheritedPermissions
                canManagePermissions
                canManageStructure
                canManageContent
                ${valuesBlock}
            }
        `;
    }
}

export const FolderModelProvider = Provider.createImplementation({
    implementation: FolderModelProviderImpl,
    dependencies: [GetFolderModelRepository]
});
