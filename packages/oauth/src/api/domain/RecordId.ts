import crypto from "node:crypto";

/** The id of a record Webiny creates itself: a pending authorization request or a grant. */
export class RecordId {
    private constructor(private readonly id: string) {}

    /** A random id: 128 bits, hex, which the CMS accepts as an entry id. */
    static generate(): RecordId {
        return new RecordId(crypto.randomBytes(16).toString("hex"));
    }

    toString(): string {
        return this.id;
    }
}
