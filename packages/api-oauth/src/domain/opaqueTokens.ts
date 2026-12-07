import crypto from "node:crypto";

/*
 * Opaque values Webiny hands out: authorization codes, refresh tokens, device codes and the ids of
 * pending requests and grants. Only a value's SHA-256 hash is stored, as the record's id, so a
 * leaked database holds nothing that can be presented, and a lookup is a single read by id.
 */

/** 256 random bits, base64url. */
export const createOpaqueToken = (): string => {
    return crypto.randomBytes(32).toString("base64url");
};

/** A random record id: 128 bits, hex, which the CMS accepts as an entry id. */
export const createRecordId = (): string => {
    return crypto.randomBytes(16).toString("hex");
};

/** The SHA-256 of a token, hex: the id its record is stored under. */
export const hashOpaqueToken = (token: string): string => {
    return crypto.createHash("sha256").update(token, "utf8").digest("hex");
};
