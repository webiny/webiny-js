import { StorageTransform } from "../abstractions/StorageTransform.js";
import { StorageCompression } from "../abstractions/StorageCompression.js";

class RichTextStorageTransformImpl implements StorageTransform.Interface {
    public readonly fieldType = "rich-text";

    public constructor(private readonly compression: StorageCompression.Interface) {}

    public async fromStorage({
        value: storageValue
    }: StorageTransform.FromStorageParams): StorageTransform.FromStorageResponse {
        if (!storageValue) {
            return storageValue;
        }

        try {
            return await this.compression.decompress(storageValue);
        } catch {
            return storageValue;
        }
    }

    public async toStorage({
        value
    }: StorageTransform.ToStorageParams): StorageTransform.ToStorageResponse {
        try {
            return await this.compression.compress(value);
        } catch {
            return value;
        }
    }
}

export const RichTextStorageTransform = StorageTransform.createImplementation({
    implementation: RichTextStorageTransformImpl,
    dependencies: [StorageCompression]
});
