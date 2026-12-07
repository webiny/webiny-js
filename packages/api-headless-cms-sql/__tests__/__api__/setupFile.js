import { setStorageOps } from "@webiny/api-core/testing/environment.js";
import { HeadlessCmsSqlFeature } from "../../src/index.js";
import { FieldSortingRegistry } from "@webiny/api-headless-cms-storage";
import { registerSQLCore } from "@webiny/api-core-sql";
import { createRegisterExtensionPlugin } from "@webiny/handler";

// The generic SQL CMS is tested on SQLite only; Postgres runs the pg CMS (`WEBINY_STORAGE=pg,sql`).
const client = await import("./createSqliteClient.js");

const knex = global.__testKnex || (await client.createKnex());

global.__testKnex = knex;
global.__testClient = client;

const tableNamePrefix = process.env.SQL_TABLE_PREFIX || process.env.WEBINY_SQL_TABLE_PREFIX || "";

setStorageOps("cms", () => {
    const plugins = [
        registerSQLCore({
            knex,
            dialect: "sqlite"
        }),
        createRegisterExtensionPlugin(context =>
            HeadlessCmsSqlFeature.register(context.container, { tableNamePrefix })
        ),
        createRegisterExtensionPlugin(({ container }) => {
            const sortingRegistry = container.resolve(FieldSortingRegistry);
            sortingRegistry.register({
                canUse: params => params.fieldId === "customSorter",
                createSort: params => {
                    const { order, fields } = params;
                    const field = Object.values(fields).find(f => f.fieldId === "createdBy");
                    if (!field) {
                        throw new Error("Impossible, but it seems there is no field createdBy.");
                    }
                    return {
                        reverse: order === "DESC",
                        valuePath: "createdBy.id",
                        field,
                        fieldId: field.fieldId
                    };
                }
            });
        })
    ];

    return {
        storageOperations: {},
        plugins
    };
});
