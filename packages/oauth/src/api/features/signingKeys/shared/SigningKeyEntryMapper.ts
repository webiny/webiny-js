import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { SIGNING_ALGORITHM } from "~/api/domain/constants.js";
import { SigningKey } from "~/api/domain/SigningKey.js";
import type { PrivateSigningJwk } from "~/api/domain/types.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";

interface SigningKeyValues {
    algorithm: string;
    publicJwk: PublicSigningJwk;
    // The private JWK as JSON, encrypted.
    privateKey: string;
    createdAt: number;
}

/**
 * A signing key to and from the CMS entry it is stored in, under its key id. The private key is
 * stored encrypted: the repository decrypts it before `toSigningKey` and encrypts it for `toValues`.
 */
export class SigningKeyEntryMapper {
    // Oldest first; two keys created in the same millisecond are ordered by id.
    static oldestFirst(entries: CmsEntry[]): CmsEntry[] {
        return [...entries].sort((a, b) => {
            const age = SigningKeyEntryMapper.values(a).createdAt;
            return (
                age - SigningKeyEntryMapper.values(b).createdAt ||
                a.entryId.localeCompare(b.entryId)
            );
        });
    }

    static toEncryptedPrivateKey(entry: CmsEntry): string {
        return SigningKeyEntryMapper.values(entry).privateKey;
    }

    static toPublicJwk(entry: CmsEntry): PublicSigningJwk {
        return SigningKeyEntryMapper.values(entry).publicJwk;
    }

    static toSigningKey(entry: CmsEntry, privateJwk: PrivateSigningJwk): SigningKey {
        const values = SigningKeyEntryMapper.values(entry);
        return SigningKey.fromStored({
            kid: entry.entryId,
            publicJwk: values.publicJwk,
            privateJwk,
            createdAt: values.createdAt
        });
    }

    static toValues(key: SigningKey, encryptedPrivateKey: string): CmsEntryValues {
        const values: SigningKeyValues = {
            algorithm: SIGNING_ALGORITHM,
            publicJwk: key.publicJwk,
            privateKey: encryptedPrivateKey,
            createdAt: key.createdAt
        };
        return values;
    }

    private static values(entry: CmsEntry): SigningKeyValues {
        return entry.values as SigningKeyValues;
    }
}
