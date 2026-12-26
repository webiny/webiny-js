import { createFeature } from "@webiny/feature/api/index.js";
import { StorageCompressionConfig } from "@webiny/api-headless-cms/exports/api/cms/storage.js";

/*
 * SQL storage stores long-text, rich-text and json values as they are: it has no item size limit to
 * stay under, and Postgres compresses large jsonb values itself (TOAST).
 */
export const FieldValueCompressionFeature = createFeature({
    name: "cms.sql.fieldValueCompression",
    register: container => {
        container.registerInstance(StorageCompressionConfig, { compress: false });
    }
});
