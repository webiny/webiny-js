/**
 * How far a file import may go: the size of what it downloads, how long it may take, how many
 * redirects it follows, and how many imports one user may have running at once.
 */
export class FileImportLimits {
    static readonly MAX_BYTES = 100 * 1024 * 1024;
    static readonly TIMEOUT_MS = 60_000;
    static readonly MAX_REDIRECTS = 5;
    static readonly MAX_ACTIVE_PER_USER = 5;

    private constructor(
        public readonly maxBytes: number,
        public readonly timeoutMs: number
    ) {}

    /** The smaller of File Manager's own upload limit and the import cap. */
    static forUploadMaxFileSize(uploadMaxFileSize: number | undefined): FileImportLimits {
        let maxBytes = FileImportLimits.MAX_BYTES;
        if (typeof uploadMaxFileSize === "number" && uploadMaxFileSize >= 0) {
            maxBytes = Math.min(maxBytes, uploadMaxFileSize);
        }
        return new FileImportLimits(maxBytes, FileImportLimits.TIMEOUT_MS);
    }
}
