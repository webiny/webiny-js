import { createAbstraction } from "@webiny/feature/api";

export interface IStorageCompressionConfig {
    /*
     * `false` stores long-text, rich-text and json values as they are. A storage registers it when
     * it has no item size limit to stay under, or compresses large values itself.
     */
    readonly compress: boolean;
}

/*
 * Set by the storage. Without it, values are compressed (DynamoDB keeps items under its 400 KB
 * limit this way).
 */
export const StorageCompressionConfig = createAbstraction<IStorageCompressionConfig>(
    "Cms/Storage/CompressionConfig"
);

export namespace StorageCompressionConfig {
    export type Interface = IStorageCompressionConfig;
}
