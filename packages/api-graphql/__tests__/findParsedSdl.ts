const isEmpty = (value: unknown): boolean => {
    return value === undefined || value === null || (Array.isArray(value) && value.length === 0);
};

const childrenOf = (value: object): [string, unknown][] => {
    if (value instanceof Map) {
        return Array.from(value, ([key, child]) => [String(key), child]);
    }
    if (value instanceof Set) {
        return Array.from(value, (child, index) => [String(index), child]);
    }
    return Object.entries(value);
};

// Follows every reference instead of listing the kinds of schema parts, so a part the product code forgets is still found.
export const findParsedSdl = (schema: object): string[] => {
    const found: string[] = [];
    const seen = new Set<object>([schema]);
    const queue: { path: string; value: object }[] = [{ path: "schema", value: schema }];

    for (const { path, value } of queue) {
        for (const [key, child] of childrenOf(value)) {
            const childPath = `${path}.${key}`;
            if (key === "astNode" || key === "extensionASTNodes") {
                if (!isEmpty(child)) {
                    found.push(childPath);
                }
                continue;
            }
            if (typeof child !== "object" || child === null || seen.has(child)) {
                continue;
            }
            seen.add(child);
            queue.push({ path: childPath, value: child });
        }
    }

    return found;
};
