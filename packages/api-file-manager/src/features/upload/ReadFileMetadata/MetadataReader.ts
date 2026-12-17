import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import {
    MetadataReader as MetadataReaderAbstraction,
    type IMetadataReader
} from "./abstractions.js";
import { FileDeliveryMetadata } from "~/domain/file/FileDeliveryMetadata.js";
import type { FileDeliveryMetadataDto } from "~/domain/file/FileDeliveryMetadata.js";

class MetadataReaderImpl implements IMetadataReader {
    private readonly keyValueStore: GlobalKeyValueStore.Interface;

    public constructor(keyValueStore: GlobalKeyValueStore.Interface) {
        this.keyValueStore = keyValueStore;
    }

    public async read(fileId: string): Promise<FileDeliveryMetadataDto | undefined> {
        const storeKey = FileDeliveryMetadata.storeKey(fileId);
        const result = await this.keyValueStore.get<FileDeliveryMetadataDto>(storeKey);

        if (result.isFail()) {
            return undefined;
        }

        return result.value;
    }
}

export const MetadataReader = MetadataReaderAbstraction.createImplementation({
    implementation: MetadataReaderImpl,
    dependencies: [GlobalKeyValueStore]
});
