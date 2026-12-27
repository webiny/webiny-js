import { createFeature } from "@webiny/feature/api";
import { StoredGroupsReader } from "./StoredGroupsReader.js";
import { StoredModelsReader } from "./StoredModelsReader.js";

/* For the CMS storages that tenants can move away from. Each one adds its own reader of entries. */
export const CmsStructureReadersFeature = createFeature({
    name: "Cms/TenantCopy/StructureReaders",
    register(container) {
        container.register(StoredGroupsReader);
        container.register(StoredModelsReader);
    }
});
