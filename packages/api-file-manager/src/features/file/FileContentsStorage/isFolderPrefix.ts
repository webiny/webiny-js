/**
 * Whether `prefix` names a folder of a tenant's files, as `FileContentsStorage.deletePrefix` takes
 * it: one or more path segments, then `/`. An empty prefix, a leading `/`, and `.` or `..` segments
 * are refused, so the prefix can only ever reach below the tenant's files.
 */
export const isFolderPrefix = (prefix: string): boolean => {
    if (!prefix.endsWith("/")) {
        return false;
    }
    const segments = prefix.slice(0, -1).split("/");
    return segments.every(segment => segment !== "" && segment !== "." && segment !== "..");
};
