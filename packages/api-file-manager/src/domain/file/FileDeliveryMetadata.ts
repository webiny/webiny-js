export interface FileDeliveryMetadataDto {
    id: string;
    bucketKey: string;
    tenant: string;
    size: number;
    contentType: string;
}

interface DeliveredFile {
    id: string;
    key: string;
    size: number;
    type: string;
}

/**
 * The record asset delivery finds a file by, on S3 and on standalone: its tenant and storage key,
 * stored globally under the file id. Every writer builds it here, so the asset resolvers always
 * read the shape they expect.
 */
export class FileDeliveryMetadata {
    private constructor(private readonly dto: FileDeliveryMetadataDto) {}

    static storeKey(fileId: string): string {
        return `FileManager/File/${fileId}/Metadata`;
    }

    static for(file: DeliveredFile, tenantId: string): FileDeliveryMetadata {
        return new FileDeliveryMetadata({
            id: file.id,
            bucketKey: `tenants/${tenantId}/files/${file.key}`,
            tenant: tenantId,
            size: file.size,
            contentType: file.type
        });
    }

    static fromStored(dto: FileDeliveryMetadataDto): FileDeliveryMetadata {
        return new FileDeliveryMetadata({ ...dto });
    }

    get storeKey(): string {
        return FileDeliveryMetadata.storeKey(this.dto.id);
    }

    get tenant(): string {
        return this.dto.tenant;
    }

    /** Whether this is the record of the file stored under the key, in the tenant. */
    isFor(key: string, tenantId: string): boolean {
        return (
            this.dto.tenant === tenantId &&
            this.dto.bucketKey === `tenants/${tenantId}/files/${key}`
        );
    }

    toStored(): FileDeliveryMetadataDto {
        return { ...this.dto };
    }
}
