export interface FileDeliveryMetadataDto {
    id: string;
    bucketKey: string;
    tenant: string;
    size: number;
    contentType: string;
    /**
     * Set only on a user's permanent upload, which has no File Manager record. A record without it,
     * including every record written before user uploads existed, is a File Manager file's.
     */
    userUpload?: true;
}

interface DeliveredFile {
    id: string;
    key: string;
    size: number;
    type: string;
}

/**
 * The record asset delivery finds a file by, on S3 and on standalone: its tenant and storage key,
 * stored globally under the file id. Every writer builds it here, and every reader finds it by
 * `storeKey()` and reads it as `FileDeliveryMetadataDto`, so the two sides can't drift apart.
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

    /** The record of a user's permanent upload. It is marked, as it has no File Manager record. */
    static forUserUpload(file: DeliveredFile, tenantId: string): FileDeliveryMetadata {
        const { dto } = FileDeliveryMetadata.for(file, tenantId);
        return new FileDeliveryMetadata({ ...dto, userUpload: true });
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
