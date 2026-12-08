import { createTable } from "@webiny/db-dynamodb";
import { DynamoDBClient } from "@webiny/db-dynamodb";
import { createFeature } from "@webiny/feature/api/index.js";
import { createOpenSearchEntity } from "@webiny/api-opensearch-aws";
import { createOpenSearchTable } from "@webiny/api-opensearch-aws";
import { ENTITIES } from "~/types.js";
import { createGroupEntity } from "~/definitions/group.js";
import { createModelEntity } from "~/definitions/model.js";
import { createEntryEntity } from "~/definitions/entry.js";
import { CmsDdbEsTable } from "~/abstractions/CmsDdbEsTable.js";
import { CmsDdbEsOsTable } from "~/abstractions/CmsDdbEsOsTable.js";
import { CmsDdbEsGroupEntity } from "~/abstractions/CmsDdbEsGroupEntity.js";
import { CmsDdbEsModelEntity } from "~/abstractions/CmsDdbEsModelEntity.js";
import { CmsDdbEsEntryEntity } from "~/abstractions/CmsDdbEsEntryEntity.js";
import { CmsDdbEsEntriesEsEntity } from "~/abstractions/CmsDdbEsEntriesEsEntity.js";

/**
 * The DynamoDB+OpenSearch CMS storage's tables and entities: built once per process, in the root
 * container. Requires DynamoDBClient to be registered there first.
 */
export const HeadlessCmsDdbEsTablesFeature = createFeature({
    name: "cms.storageOperations.openSearch.tables",
    register: container => {
        const db = container.resolve(DynamoDBClient);
        const documentClient = db.client;

        const tableInstance = createTable({
            name: process.env.DB_TABLE as string,
            documentClient
        });
        const tableElasticsearchInstance = createOpenSearchTable({
            name: process.env.DB_TABLE_OPENSEARCH as string,
            documentClient
        });

        const groupEntity = createGroupEntity({
            entityName: ENTITIES.GROUPS,
            table: tableInstance
        });
        const modelEntity = createModelEntity({
            entityName: ENTITIES.MODELS,
            table: tableInstance
        });
        const entryEntity = createEntryEntity({
            entityName: ENTITIES.ENTRIES,
            table: tableInstance
        });
        const entriesEsEntity = createOpenSearchEntity({
            entityName: ENTITIES.ENTRIES_ES,
            table: tableElasticsearchInstance
        });

        container.registerInstance(CmsDdbEsTable, tableInstance);
        container.registerInstance(CmsDdbEsOsTable, tableElasticsearchInstance);
        container.registerInstance(CmsDdbEsGroupEntity, groupEntity);
        container.registerInstance(CmsDdbEsModelEntity, modelEntity);
        container.registerInstance(CmsDdbEsEntryEntity, entryEntity);
        container.registerInstance(CmsDdbEsEntriesEsEntity, entriesEsEntity);
    }
});
