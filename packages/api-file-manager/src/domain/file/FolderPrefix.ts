/**
 * A folder of a tenant's files, as `FileContentsStorage.deletePrefix` takes it: one or more path
 * segments, then `/` (`tmp/2026-12-01/`). An empty prefix, a leading `/`, and `.` or `..` segments
 * are refused, so a prefix can only ever reach below the tenant's files, never all of them.
 */
export class FolderPrefix {
    private constructor(private readonly value: string) {}

    /** Throws for anything that isn't a folder prefix: prefixes are built in code, never input. */
    static from(value: string): FolderPrefix {
        if (!FolderPrefix.isValid(value)) {
            throw new Error(`Not a folder prefix: "${value}".`);
        }
        return new FolderPrefix(value);
    }

    static isValid(value: string): boolean {
        if (!value.endsWith("/")) {
            return false;
        }
        const folder = value.slice(0, -1);
        const segments = folder.split("/");
        return segments.every(segment => segment !== "" && segment !== "." && segment !== "..");
    }

    /** The folder without its trailing `/`. */
    toFolderKey(): string {
        return this.value.slice(0, -1);
    }

    toString(): string {
        return this.value;
    }
}
