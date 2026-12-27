import { createFeature } from "@webiny/feature/api/index.js";
import { SqlGroupsWriter } from "./SqlGroupsWriter.js";
import { SqlModelsWriter } from "./SqlModelsWriter.js";

/* Only Postgres registers it: a tenant can't move to SQLite. */
export const CmsStructureWritersFeature = createFeature({
    name: "cms.sql.tenantCopy.structureWriters",
    register: container => {
        container.register(SqlGroupsWriter);
        container.register(SqlModelsWriter);
    }
});
