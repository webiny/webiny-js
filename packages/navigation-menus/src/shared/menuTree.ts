export const MAX_NODE_DEPTH = 10;
export const MAX_LIST_NODES = 20;
/** Every node of a tree counts, tombstones too. */
export const MAX_TOTAL_NODES = 2000;
export const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{6,40}$/;

export const generateNodeId = (): string => {
    const buffer = new Uint8Array(16);
    const bytes = globalThis.crypto.getRandomValues(buffer);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
};
