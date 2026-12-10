import { parseJson } from "@webiny/utils/parseJson.js";
import { StorageTransform } from "../abstractions/StorageTransform.js";
import { CompressionHandler } from "@webiny/utils/exports/api.js";
import { TextFieldTypes } from "~/features/modelBuilder/index.js";

/*
 * Compresses on every storage, without `StorageCompression`: a compressed-text field asks for
 * compression by its type. Its reads detect a compressed value by the word "compression" in the
 * text, so a plain value that contains that word would be read wrong if it were stored uncompressed.
 */
class CompressedTextStorageTransformImpl implements StorageTransform.Interface<string, string> {
    public readonly fieldType = TextFieldTypes.COMPRESSED;

    public constructor(private readonly compressionHandler: CompressionHandler.Interface) {}

    public async fromStorage(
        params: StorageTransform.FromStorageParams<unknown, string>
    ): StorageTransform.FromStorageResponse<string> {
        const { value } = params;
        if (typeof value !== "string") {
            return value as string;
        } else if (!value.includes("compression")) {
            return value;
        }
        try {
            const parsed = parseJson(value);
            return await this.compressionHandler.decompress<string>(parsed);
        } catch {
            return value;
        }
    }

    public async toStorage(
        params: StorageTransform.ToStorageParams<unknown, string>
    ): StorageTransform.ToStorageResponse<string> {
        const { value } = params;
        if (typeof value !== "string") {
            return value as string;
        }

        try {
            return JSON.stringify(await this.compressionHandler.compress(value));
        } catch {
            return value;
        }
    }
}

export const CompressedTextStorageTransform = StorageTransform.createImplementation({
    implementation: CompressedTextStorageTransformImpl,
    dependencies: [CompressionHandler]
});
