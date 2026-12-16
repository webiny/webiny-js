import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { FileDeliveryMetadata } from "@webiny/api-file-manager/domain/file/FileDeliveryMetadata.js";
import type { FileDeliveryMetadataDto } from "@webiny/api-file-manager/domain/file/FileDeliveryMetadata.js";

export class MetadataReader {
    constructor(private keyValueStore: GlobalKeyValueStore.Interface) {}

    async read(fileId: string): Promise<FileDeliveryMetadataDto | undefined> {
        const result = await this.keyValueStore.get<FileDeliveryMetadataDto>(
            FileDeliveryMetadata.storeKey(fileId)
        );

        if (result.isFail()) {
            return undefined;
        }

        return result.value;
    }
}
