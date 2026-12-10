/** A pending upload as it is stored. Times are milliseconds since the epoch. */
export interface PendingUploadDto {
    id: string;
    // The id the file's record gets. Not the upload's own: CMS entry ids are unique per tenant.
    fileId: string;
    key: string;
    name: string;
    type: string;
    size: number;
    folderId: string;
    createdById: string;
    createdAt: number;
    expiresAt: number;
    /*
     * Set just before the file's record is created. From then on the bytes may be the file's, and
     * nothing that deletes the pending upload deletes them.
     */
    completingAt: number | null;
}

/** What storage reports for the uploaded bytes. */
export interface UploadedContents {
    size: number;
    // `null` where storage doesn't keep a content type.
    contentType: string | null;
}
