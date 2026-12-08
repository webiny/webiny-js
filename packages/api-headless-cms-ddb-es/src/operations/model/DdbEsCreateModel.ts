import type { CmsModelStorageOperationsCreateParams } from "@webiny/api-headless-cms/types/index.js";
import WebinyError from "@webiny/error";
import { createConfigurations } from "@webiny/api-headless-cms-utils-os/configurations.js";
import { CreateModelStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/model/CreateModelStorageOperation.js";
import { CmsDdbEsModelEntity } from "~/abstractions/CmsDdbEsModelEntity.js";
import { OpenSearchClient } from "@webiny/api-opensearch/exports/api/opensearch.js";
import { createKeys } from "./keys.js";
import { createType } from "./keys.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { CmsModelOpenSearchIndexProvider } from "@webiny/api-headless-cms-utils-os/exports/api/cms/opensearch.js";

class DdbEsCreateModelImpl implements CreateModelStorageOperation.Interface {
    private elasticsearch;

    constructor(
        private entity: CmsDdbEsModelEntity.Interface,
        openSearchClient: OpenSearchClient.Interface,
        private indexProvider: CmsModelOpenSearchIndexProvider.Interface,
        private scopeTenant: ScopeTenant.Interface
    ) {
        this.elasticsearch = openSearchClient.use();
    }

    async execute(params: CmsModelStorageOperationsCreateParams) {
        const { model } = params;
        const tenant = this.scopeTenant.getId();

        const configurations = createConfigurations(this.indexProvider);
        const { index } = await configurations.es({
            model
        });

        const keys = createKeys({ tenant, modelId: model.modelId });

        let error;
        try {
            await this.entity.put({
                data: { ...model, tenant },
                ...keys,
                TYPE: createType()
            });
            return model;
        } catch (ex) {
            error = ex;
        }
        try {
            await this.elasticsearch.indices.delete({
                index,
                ignore_unavailable: true
            });
        } catch (ex) {
            throw new WebinyError(
                `Could not delete elasticsearch index "${index}" after model record failed to be created.`,
                "DELETE_MODEL_INDEX_ERROR",
                {
                    dynamodbError: error,
                    elasticsearchError: ex
                }
            );
        }
        throw error;
    }
}

export const DdbEsCreateModel = CreateModelStorageOperation.createImplementation({
    implementation: DdbEsCreateModelImpl,
    dependencies: [
        CmsDdbEsModelEntity,
        OpenSearchClient,
        CmsModelOpenSearchIndexProvider,
        ScopeTenant
    ]
});
