import type { FileUploadRequestDto } from "./types.js";

/** An agent's request for the signed-in person to upload a file, as the upload page shows it. */
export class FileUploadRequest {
    private constructor(private readonly dto: FileUploadRequestDto) {}

    static fromDto(dto: FileUploadRequestDto): FileUploadRequest {
        return new FileUploadRequest({ ...dto });
    }

    get id(): string {
        return this.dto.id;
    }

    get clientName(): string {
        return this.dto.clientName;
    }

    // The tenant the file goes to.
    get tenant(): string {
        return this.dto.tenant;
    }

    get note(): string | null {
        return this.dto.note;
    }

    get folderId(): string | null {
        return this.dto.folderId;
    }

    isOpen(): boolean {
        return this.dto.status === "pending";
    }

    isUploaded(): boolean {
        return this.dto.status === "uploaded";
    }

    isInTenant(tenantId: string | null): boolean {
        return this.dto.tenant === tenantId;
    }

    // What the page says it is for.
    describe(): string {
        if (this.dto.name) {
            return `${this.dto.clientName} asked you to upload: ${this.dto.name}.`;
        }
        return `${this.dto.clientName} asked you to upload a file.`;
    }
}
