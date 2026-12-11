import { CompressionHandler } from "@webiny/utils/exports/api.js";
import { StorageCompression as StorageCompressionAbstraction } from "./abstractions/StorageCompression.js";
import { StorageCompressionConfig } from "./abstractions/StorageCompressionConfig.js";

class StorageCompressionImpl implements StorageCompressionAbstraction.Interface {
    public constructor(
        private readonly compressionHandler: CompressionHandler.Interface,
        private readonly config?: StorageCompressionConfig.Interface
    ) {}

    public isEnabled(): boolean {
        return this.config?.compress !== false;
    }

    public async compress<T>(value: T): Promise<unknown> {
        if (!this.isEnabled()) {
            return value;
        }
        return this.compressionHandler.compress(value);
    }

    public async decompress<T>(value: unknown): Promise<T> {
        return this.compressionHandler.decompress<T>(value);
    }
}

export const StorageCompression = StorageCompressionAbstraction.createImplementation({
    implementation: StorageCompressionImpl,
    dependencies: [CompressionHandler, [StorageCompressionConfig, { optional: true }]]
});
