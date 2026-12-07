import crypto from "node:crypto";
import { SIGNING_ALGORITHM } from "~/api/domain/constants.js";
import type { PrivateSigningJwk } from "~/api/domain/types.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import type { SigningKey } from "~/api/domain/types.js";

/*
 * The key id: the key's JWK thumbprint (RFC 7638), hex rather than base64url, so it can also be the
 * id of the key's CMS entry. Derived from the key itself, so the same key always gets the same id.
 */
const computeKeyId = (jwk: PrivateSigningJwk): string => {
    // RFC 7638 §3.2: the required members only, in lexicographic order, no whitespace.
    const canonical = JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });
    return crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
};

/** A P-256 private key as a signing key pair. The caller checks the key is EC P-256. */
export const toSigningKey = (privateKey: crypto.KeyObject, createdAt: number): SigningKey => {
    const exported = privateKey.export({ format: "jwk" });
    const privateJwk: PrivateSigningJwk = {
        kty: "EC",
        crv: "P-256",
        x: String(exported.x),
        y: String(exported.y),
        d: String(exported.d)
    };
    const kid = computeKeyId(privateJwk);

    const publicJwk: PublicSigningJwk = {
        kty: "EC",
        crv: "P-256",
        x: privateJwk.x,
        y: privateJwk.y,
        kid,
        alg: SIGNING_ALGORITHM,
        use: "sig"
    };

    return { kid, publicJwk, privateJwk, createdAt };
};
