import { createFeature } from "@webiny/feature/api/index.js";
import { CmsStructureReadersFeature } from "@webiny/api-headless-cms/features/tenantCopy/feature.js";
import { CmsPartitions } from "./CmsPartitions.js";
import { CopiedEntryEntity } from "./abstractions.js";
import { DdbEntriesReader } from "./DdbEntriesReader.js";
import type { IEntryEntity } from "~/definitions/types.js";

interface DdbTenantCopyContext {
    entryEntity: IEntryEntity;
}

/* Tenants can move away from DynamoDB, not to it. */
export const DdbTenantCopyFeature = createFeature<DdbTenantCopyContext>({
    name: "cms.ddb.tenantCopy",
    register: (container, { entryEntity }) => {
        CmsStructureReadersFeature.register(container);
        container.registerInstance(CopiedEntryEntity, entryEntity);
        container.register(DdbEntriesReader);
        container.register(CmsPartitions);
    }
});
