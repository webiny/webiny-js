import { StorageTransform } from "../abstractions/StorageTransform.js";
import { StorageCompression } from "../abstractions/StorageCompression.js";

class JsonStorageTransformImpl implements StorageTransform.Interface {
    public fieldType = "json";

    public constructor(private readonly compression: StorageCompression.Interface) {}

    public async fromStorage({
        value
    }: StorageTransform.FromStorageParams): StorageTransform.FromStorageResponse {
        if (!value) {
            return value;
        }

        return await this.compression.decompress(value);
    }

    public async toStorage({
        value
    }: StorageTransform.ToStorageParams): StorageTransform.ToStorageResponse {
        return await this.compression.compress(value);
    }
}

export const JsonStorageTransform = StorageTransform.createImplementation({
    implementation: JsonStorageTransformImpl,
    dependencies: [StorageCompression]
});
