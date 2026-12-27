import { createFeature } from "@webiny/feature/api/index.js";
import { CmsStructureReadersFeature } from "@webiny/api-headless-cms/features/tenantCopy/feature.js";
import { CmsStructureWritersFeature } from "@webiny/api-headless-cms-sql/features/tenantCopy/feature.js";
import { PgEntriesReader } from "./PgEntriesReader.js";
import { PgEntriesWriter } from "./PgEntriesWriter.js";
import { PgTenantEntries } from "./TenantEntries.js";

/* Tenants can move away from Postgres, and to it. */
export const PgTenantCopyFeature = createFeature({
    name: "cms.pg.tenantCopy",
    register: container => {
        container.register(PgTenantEntries);
        CmsStructureReadersFeature.register(container);
        container.register(PgEntriesReader);

        CmsStructureWritersFeature.register(container);
        // One per tenant scope: it remembers between batches which models it has refreshed.
        container.register(PgEntriesWriter).inSingletonScope();
    }
});
