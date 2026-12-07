/** The `where.*` errors as "<path>: <message>" lines for the raw editor. */
export const rawWhereErrors = (errors: Record<string, string>): string[] => {
    const lines: string[] = [];
    for (const [path, message] of Object.entries(errors)) {
        if (path === "where" || path.startsWith("where.")) {
            lines.push(`${path}: ${message}`);
        }
    }
    return lines;
};
