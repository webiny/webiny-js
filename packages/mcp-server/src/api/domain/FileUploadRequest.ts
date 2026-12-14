import { randomBytes } from "node:crypto";
import type { FileUploadRequestStatus } from "./FileUploadRequestStatus.js";

// Where a request stands, as the agent and the person see it.
export type FileUploadRequestProgress = "pending" | "uploaded" | "expired";

export interface FileUploadRequestPersonView {
    id: string;
    clientName: string;
    tenant: string;
    name: string | null;
    folderId: string | null;
    note: string | null;
    status: FileUploadRequestProgress;
    fileId: string | null;
    // ISO 8601.
    expiresAt: string;
}

/** An upload request as it is stored. Times are milliseconds since the epoch. */
export interface FileUploadRequestDto {
    id: string;
    // The connection that asked: only it can read the request back.
    grantId: string;
    clientId: string;
    clientName: string;
    // The tenant the file goes to: the one the asking call ran in.
    tenant: string;
    // The person asked: only they can answer it.
    identityId: string;
    // Optional hints the agent gave, shown on the upload page.
    name: string | null;
    folderId: string | null;
    note: string | null;
    status: FileUploadRequestStatus;
    fileId: string | null;
    createdAt: number;
    expiresAt: number;
}

interface CreateFileUploadRequestParams {
    grantId: string;
    clientId: string;
    clientName: string;
    tenant: string;
    identityId: string;
    name?: string | null;
    folderId?: string | null;
    note?: string | null;
    now: number;
}

/**
 * An agent's request for the person to upload a file in Admin. The agent can't pass on a file the
 * person has (an attachment in a chat app, a file on their computer), so it hands them a link to
 * Admin's upload page instead, and checks back for the file.
 */
export class FileUploadRequest {
    static readonly LIFETIME_MS = 30 * 60 * 1000;
    // How many unexpired, unanswered requests one person can have at once.
    static readonly OPEN_LIMIT = 10;
    static readonly MAX_NOTE_LENGTH = 500;

    private constructor(private readonly dto: FileUploadRequestDto) {}

    static create(params: CreateFileUploadRequestParams): FileUploadRequest {
        // The id is in the link the agent shows, so it can't be guessed. Hex: CMS entry ids take no `_`.
        const id = randomBytes(18).toString("hex");
        return new FileUploadRequest({
            id,
            grantId: params.grantId,
            clientId: params.clientId,
            clientName: params.clientName,
            tenant: params.tenant,
            identityId: params.identityId,
            name: params.name || null,
            folderId: params.folderId || null,
            note: FileUploadRequest.trimNote(params.note),
            status: "pending",
            fileId: null,
            createdAt: params.now,
            expiresAt: params.now + FileUploadRequest.LIFETIME_MS
        });
    }

    static fromStored(dto: FileUploadRequestDto): FileUploadRequest {
        return new FileUploadRequest({ ...dto });
    }

    get id(): string {
        return this.dto.id;
    }

    get tenant(): string {
        return this.dto.tenant;
    }

    get identityId(): string {
        return this.dto.identityId;
    }

    get fileId(): string | null {
        return this.dto.fileId;
    }

    get expiresAt(): number {
        return this.dto.expiresAt;
    }

    get status(): FileUploadRequestStatus {
        return this.dto.status;
    }

    hasExpired(now: number): boolean {
        return now >= this.dto.expiresAt;
    }

    // Still waiting for the person's file.
    isOpen(now: number): boolean {
        return this.dto.status === "pending" && !this.hasExpired(now);
    }

    wasMadeBy(grantId: string): boolean {
        return this.dto.grantId === grantId;
    }

    isFor(identityId: string): boolean {
        return this.dto.identityId === identityId;
    }

    // The file goes to the request's tenant, so only a call in that tenant can answer or read it.
    isInTenant(tenantId: string): boolean {
        return this.dto.tenant === tenantId;
    }

    /** Where the request stands for whoever checks it: `expired` once it can't take a file. */
    progressAt(now: number): FileUploadRequestProgress {
        if (this.dto.status === "uploaded") {
            return "uploaded";
        }
        if (this.hasExpired(now)) {
            return "expired";
        }
        return "pending";
    }

    /** What the person answering it sees: who asks, for what, and where the file goes. */
    toPersonView(now: number): FileUploadRequestPersonView {
        return {
            id: this.dto.id,
            clientName: this.dto.clientName,
            tenant: this.dto.tenant,
            name: this.dto.name,
            folderId: this.dto.folderId,
            note: this.dto.note,
            status: this.progressAt(now),
            fileId: this.dto.fileId,
            expiresAt: new Date(this.dto.expiresAt).toISOString()
        };
    }

    /** The request with the person's file. Only an open request can take one. */
    complete(fileId: string): FileUploadRequest {
        return new FileUploadRequest({ ...this.dto, status: "uploaded", fileId });
    }

    toDto(): FileUploadRequestDto {
        return { ...this.dto };
    }

    private static trimNote(note: string | null | undefined): string | null {
        const trimmed = (note ?? "").trim();
        if (!trimmed) {
            return null;
        }
        return trimmed.slice(0, FileUploadRequest.MAX_NOTE_LENGTH);
    }
}
