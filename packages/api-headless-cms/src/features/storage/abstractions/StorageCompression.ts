import { createAbstraction } from "@webiny/feature/api";

export interface IStorageCompression {
    isEnabled(): boolean;
    compress<T>(value: T): Promise<unknown>;
    decompress<T>(value: unknown): Promise<T>;
}

/*
 * Compresses field values for the storage transforms when the storage wants them compressed, and
 * reads back both compressed and plain values.
 */
export const StorageCompression = createAbstraction<IStorageCompression>("Cms/Storage/Compression");

export namespace StorageCompression {
    export type Interface = IStorageCompression;
}
