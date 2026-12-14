import crypto from "node:crypto";
import { Result } from "@webiny/feature/api";
import { SIGNING_ALGORITHM } from "~/api/domain/constants.js";
import { InvalidSigningKeyError } from "~/api/domain/errors.js";
import type { PrivateSigningJwk } from "~/api/domain/types.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";

interface StoredSigningKey {
    kid: string;
    publicJwk: PublicSigningJwk;
    privateJwk: PrivateSigningJwk;
    createdAt: number;
}

/** An ES256 (P-256) signing key pair: the key tokens are signed with, and its published half. */
export class SigningKey {
    private constructor(
        public readonly kid: string,
        public readonly publicJwk: PublicSigningJwk,
        public readonly privateJwk: PrivateSigningJwk,
        public readonly createdAt: number
    ) {}

    /** A new key pair. */
    static generate(createdAt: number): SigningKey {
        const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
        return SigningKey.fromPrivateKey(privateKey, createdAt);
    }

    /**
     * A signing key the deployment provides (`WEBINY_OAUTH_SIGNING_KEY`): an EC P-256 private key,
     * as a PEM (PKCS#8 or SEC1) or as a JWK with `d`.
     */
    static parse(value: string): Result<SigningKey, InvalidSigningKeyError> {
        let privateKey: crypto.KeyObject;
        try {
            privateKey = SigningKey.importPrivateKey(value);
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            return Result.fail(new InvalidSigningKeyError(reason));
        }

        const curve = privateKey.asymmetricKeyDetails?.namedCurve;
        if (privateKey.asymmetricKeyType !== "ec" || curve !== "prime256v1") {
            return Result.fail(new InvalidSigningKeyError("it must be an EC P-256 private key."));
        }

        // A key from the environment has no creation time; it is the only key while it is set.
        return Result.ok(SigningKey.fromPrivateKey(privateKey, 0));
    }

    /** A P-256 private key as a signing key pair. The caller checks the key is EC P-256. */
    static fromPrivateKey(privateKey: crypto.KeyObject, createdAt: number): SigningKey {
        const exported = privateKey.export({ format: "jwk" });
        const privateJwk: PrivateSigningJwk = {
            kty: "EC",
            crv: "P-256",
            x: String(exported.x),
            y: String(exported.y),
            d: String(exported.d)
        };
        const kid = SigningKey.computeKeyId(privateJwk);

        const publicJwk: PublicSigningJwk = {
            kty: "EC",
            crv: "P-256",
            x: privateJwk.x,
            y: privateJwk.y,
            kid,
            alg: SIGNING_ALGORITHM,
            use: "sig"
        };

        return new SigningKey(kid, publicJwk, privateJwk, createdAt);
    }

    /** A key as the repository stored it. */
    static fromStored(stored: StoredSigningKey): SigningKey {
        return new SigningKey(stored.kid, stored.publicJwk, stored.privateJwk, stored.createdAt);
    }

    private static importPrivateKey(value: string): crypto.KeyObject {
        const trimmed = value.trim();
        if (trimmed.startsWith("{")) {
            const jwk = JSON.parse(trimmed);
            return crypto.createPrivateKey({ key: jwk, format: "jwk" });
        }
        return crypto.createPrivateKey({ key: trimmed, format: "pem" });
    }

    /*
     * The key id: the key's JWK thumbprint (RFC 7638), hex rather than base64url, so it can also be
     * the id of the key's CMS entry. Derived from the key itself, so the same key always gets the
     * same id.
     */
    private static computeKeyId(jwk: PrivateSigningJwk): string {
        // RFC 7638 §3.2: the required members only, in lexicographic order, no whitespace.
        const canonical = JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });
        return crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
    }
}
