import { createAbstraction } from "@webiny/feature/api";
import type { FileDeliveryMetadataDto } from "~/domain/file/FileDeliveryMetadata.js";

export interface IMetadataReader {
    read(fileId: string): Promise<FileDeliveryMetadataDto | undefined>;
}

export const MetadataReader = createAbstraction<IMetadataReader>(
    "FileManager/Upload/MetadataReader"
);

export namespace MetadataReader {
    export type Interface = IMetadataReader;
    export type Metadata = FileDeliveryMetadataDto;
}
