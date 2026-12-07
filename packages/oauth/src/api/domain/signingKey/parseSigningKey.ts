import crypto from "node:crypto";
import { Result } from "@webiny/feature/api";
import { InvalidSigningKeyError } from "~/api/domain/errors.js";
import type { SigningKey } from "~/api/domain/types.js";
import { toSigningKey } from "./toSigningKey.js";

const createPrivateKey = (value: string): crypto.KeyObject => {
    const trimmed = value.trim();
    if (trimmed.startsWith("{")) {
        const jwk = JSON.parse(trimmed);
        return crypto.createPrivateKey({ key: jwk, format: "jwk" });
    }
    return crypto.createPrivateKey({ key: trimmed, format: "pem" });
};

/**
 * A signing key the deployment provides (`WEBINY_OAUTH_SIGNING_KEY`): an EC P-256 private key, as a
 * PEM (PKCS#8 or SEC1) or as a JWK with `d`.
 */
export const parseSigningKey = (value: string): Result<SigningKey, InvalidSigningKeyError> => {
    let privateKey: crypto.KeyObject;
    try {
        privateKey = createPrivateKey(value);
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        return Result.fail(new InvalidSigningKeyError(reason));
    }

    const curve = privateKey.asymmetricKeyDetails?.namedCurve;
    if (privateKey.asymmetricKeyType !== "ec" || curve !== "prime256v1") {
        return Result.fail(new InvalidSigningKeyError("it must be an EC P-256 private key."));
    }

    // A key from the environment has no creation time; it is the only key while it is set.
    return Result.ok(toSigningKey(privateKey, 0));
};
