import { createHash } from "node:crypto";

/*
 * A hash of what a storage has for a record. The same content gives the same one, whatever the order of
 * its keys, whether its dates are objects or text, and whether it was read from a database or is about
 * to be written.
 */
export class ContentFingerprint {
    static of(content: unknown): string {
        return createHash("sha256").update(ContentFingerprint.serialize(content)).digest("hex");
    }

    /* JSON with sorted keys. `JSON.stringify` alone keeps the order in which an object was built. */
    private static serialize(value: unknown): string {
        if (typeof value === "string") {
            // A database stores half of a surrogate pair as U+FFFD.
            return JSON.stringify(value.toWellFormed());
        }
        if (typeof value !== "object" || value === null) {
            return JSON.stringify(value) ?? "null";
        }
        if (value instanceof Date) {
            return JSON.stringify(value);
        }
        if (Array.isArray(value)) {
            return `[${value.map(item => ContentFingerprint.serialize(item)).join(",")}]`;
        }
        const properties = Object.entries(value)
            .filter(([, item]) => item !== undefined)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([key, item]) => {
                return `${ContentFingerprint.serialize(key)}:${ContentFingerprint.serialize(item)}`;
            });
        return `{${properties.join(",")}}`;
    }
}
