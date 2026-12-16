import { createHash } from "node:crypto";
import stringify from "fast-json-stable-stringify";

/** A SHA-256 hex digest. A value is hashed as stable JSON, so its key order does not matter. */
export class Sha256Hash {
    private constructor(private readonly hex: string) {}

    static fromText(text: string): Sha256Hash {
        const hex = createHash("sha256").update(text).digest("hex");
        return new Sha256Hash(hex);
    }

    static fromValue(value: unknown): Sha256Hash {
        const text = stringify(value) ?? "";
        return Sha256Hash.fromText(text);
    }

    /** The first `length` hex characters. */
    prefix(length: number): string {
        return this.hex.slice(0, length);
    }

    toString(): string {
        return this.hex;
    }
}
