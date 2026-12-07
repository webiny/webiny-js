import crypto from "node:crypto";
import type { SigningKey } from "~/api/domain/types.js";
import { toSigningKey } from "./toSigningKey.js";

/** A new ES256 (P-256) key pair. */
export const generateSigningKey = (createdAt: number): SigningKey => {
    const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
    return toSigningKey(privateKey, createdAt);
};
