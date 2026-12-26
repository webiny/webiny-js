/** What the API's `mcp.getFileUploadRequest` answers with. */
export interface FileUploadRequestDto {
    id: string;
    clientName: string;
    tenant: string;
    name: string | null;
    folderId: string | null;
    note: string | null;
    // pending, uploaded or expired.
    status: string;
    fileId: string | null;
    // ISO 8601.
    expiresAt: string;
}

/** The file the person uploaded, as File Manager created it. */
export interface UploadedFileDto {
    id: string;
    name: string;
}

export interface UploadProgressDto {
    sent: number;
    total: number;
    percentage: number;
}
