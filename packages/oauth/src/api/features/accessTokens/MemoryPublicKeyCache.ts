import crypto from "node:crypto";
import type { KeyObject } from "node:crypto";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import type { PublicKeyCache } from "./abstractions.js";

/**
 * In memory, so one instance has to outlive the request containers: `OAuthFeature` registers the
 * same instance in every one of them (`registerInstance`).
 */
export class MemoryPublicKeyCache implements PublicKeyCache.Interface {
    private keys = new Map<string, KeyObject>();

    public get(jwk: PublicSigningJwk): KeyObject {
        const cached = this.keys.get(jwk.kid);
        if (cached) {
            return cached;
        }
        const key = crypto.createPublicKey({ key: { ...jwk }, format: "jwk" });
        this.keys.set(jwk.kid, key);
        return key;
    }
}
