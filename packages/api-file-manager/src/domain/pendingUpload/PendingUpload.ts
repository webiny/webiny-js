import { mdbid } from "@webiny/utils";
import type { FileData } from "~/features/upload/types.js";
import type { PendingUploadDto } from "./types.js";
import type { UploadedContents } from "./types.js";

interface CreatePendingUploadParams {
    // The id and key the upload modifiers gave the file.
    file: FileData;
    folderId: string;
    createdById: string;
    now: number;
}

/**
 * A file a client was given an upload URL for, to send straight to storage, whose record isn't
 * created yet. It is created only once the client says it is done and the stored bytes match what
 * it declared here.
 */
export class PendingUpload {
    // How long the upload URL, and the pending upload, stay valid.
    static readonly LIFETIME_MS = 60 * 60 * 1000;
    // How many unexpired uploads one user can have open in a tenant at once.
    static readonly OPEN_LIMIT = 10;
    /*
     * How long the record outlives its expiry, so the user's next upload still finds it and deletes
     * the bytes it may have left behind before storage deletes the record itself.
     */
    static readonly RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

    private constructor(private readonly dto: PendingUploadDto) {}

    static create(params: CreatePendingUploadParams): PendingUpload {
        return new PendingUpload({
            id: mdbid(),
            fileId: params.file.id,
            key: params.file.key,
            name: params.file.name,
            type: params.file.type,
            size: params.file.size,
            folderId: params.folderId,
            createdById: params.createdById,
            createdAt: params.now,
            expiresAt: params.now + PendingUpload.LIFETIME_MS,
            completingAt: null
        });
    }

    static fromStored(dto: PendingUploadDto): PendingUpload {
        return new PendingUpload({ ...dto });
    }

    get id(): string {
        return this.dto.id;
    }

    get fileId(): string {
        return this.dto.fileId;
    }

    get key(): string {
        return this.dto.key;
    }

    get name(): string {
        return this.dto.name;
    }

    get type(): string {
        return this.dto.type;
    }

    get size(): number {
        return this.dto.size;
    }

    get folderId(): string {
        return this.dto.folderId;
    }

    get createdById(): string {
        return this.dto.createdById;
    }

    get expiresAt(): number {
        return this.dto.expiresAt;
    }

    // When storage may delete the record on its own.
    get retainUntil(): number {
        return this.dto.expiresAt + PendingUpload.RETENTION_MS;
    }

    /*
     * Whether the stored bytes are still only this upload's, so deleting the upload may delete them.
     * Not once completing started: the file's record may hold the same key.
     */
    get ownsContents(): boolean {
        return this.dto.completingAt === null;
    }

    startCompleting(now: number): PendingUpload {
        return new PendingUpload({ ...this.dto, completingAt: now });
    }

    // Only when the file's record is known not to exist.
    cancelCompleting(): PendingUpload {
        return new PendingUpload({ ...this.dto, completingAt: null });
    }

    hasExpired(now: number): boolean {
        return now >= this.dto.expiresAt;
    }

    isOwnedBy(identityId: string): boolean {
        return this.dto.createdById === identityId;
    }

    /**
     * Whether the stored bytes are what was declared: the exact size, and the type when storage
     * keeps one. Parameters (`; charset=utf-8`) and case don't count.
     */
    matches(uploaded: UploadedContents): boolean {
        if (uploaded.size !== this.dto.size) {
            return false;
        }
        if (uploaded.contentType === null) {
            return true;
        }
        const declared = PendingUpload.mediaType(this.dto.type);
        const received = PendingUpload.mediaType(uploaded.contentType);
        return declared === received;
    }

    toDto(): PendingUploadDto {
        return { ...this.dto };
    }

    private static mediaType(contentType: string): string {
        const [mediaType] = contentType.split(";");
        return mediaType.trim().toLowerCase();
    }
}
