/**
 * The folder a file lives in. A file with no folder lives in the root folder.
 */
export class FolderId {
    static readonly ROOT = "root";

    private constructor(private readonly value: string) {}

    /** A missing or empty id is the root folder. */
    static from(raw?: string | null): FolderId {
        return new FolderId(raw || FolderId.ROOT);
    }

    isRoot(): boolean {
        return this.value === FolderId.ROOT;
    }

    toString(): string {
        return this.value;
    }
}
