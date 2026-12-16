/** Ids of menu tree nodes. */
export class MenuNodeId {
    /** 32 lowercase hex characters. */
    static generate(): string {
        const buffer = new Uint8Array(16);
        const bytes = globalThis.crypto.getRandomValues(buffer);
        return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
    }
}
