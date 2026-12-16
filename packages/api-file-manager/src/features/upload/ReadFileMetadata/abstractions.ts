import { createAbstraction } from "@webiny/feature/api";
import type { FileDeliveryMetadataDto } from "~/domain/file/FileDeliveryMetadata.js";

// The delivery record, as stored.
export type AssetMetadata = FileDeliveryMetadataDto;

export interface IMetadataReader {
    read(fileId: string): Promise<AssetMetadata | undefined>;
}

export const MetadataReader = createAbstraction<IMetadataReader>(
    "FileManager/Upload/MetadataReader"
);

export namespace MetadataReader {
    export type Interface = IMetadataReader;
    export type Metadata = AssetMetadata;
}
