import { createFeature } from "@webiny/feature/api/index.js";
import { CmsStructureReadersFeature } from "@webiny/api-headless-cms/features/tenantCopy/feature.js";
import { ChangedModelsSync } from "./ChangedModelsSync.js";
import { PgEntriesReader } from "./PgEntriesReader.js";
import { PgEntriesWriter } from "./PgEntriesWriter.js";
import { PgGroupsWriter } from "./PgGroupsWriter.js";
import { PgModelsWriter } from "./PgModelsWriter.js";
import { PgTenantEntries } from "./TenantEntries.js";

/* Tenants can move away from Postgres, and to it. */
export const PgTenantCopyFeature = createFeature({
    name: "cms.pg.tenantCopy",
    register: container => {
        container.register(PgTenantEntries);
        CmsStructureReadersFeature.register(container);
        container.register(PgEntriesReader);

        container.register(PgGroupsWriter);
        container.register(PgModelsWriter);
        container.register(ChangedModelsSync).inSingletonScope();
        // One per tenant scope: it remembers between batches which models it has refreshed.
        container.register(PgEntriesWriter).inSingletonScope();
    }
});
