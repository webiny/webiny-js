import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { RefreshToken } from "~/api/domain/RefreshToken.js";
import type { StoredRefreshTokenDto } from "~/api/domain/types.js";

type RefreshTokenValues = Omit<StoredRefreshTokenDto, "tokenHash">;

/** A refresh token to and from the CMS entry it is stored in, under the hash of the token. */
export class RefreshTokenEntryMapper {
    static toRefreshToken(entry: CmsEntry): RefreshToken {
        const values = entry.values as RefreshTokenValues;
        return RefreshToken.fromStored({ ...values, tokenHash: entry.entryId });
    }

    static toValues(token: RefreshToken): CmsEntryValues {
        const { tokenHash: _tokenHash, ...values } = token.toDto();
        return values;
    }
}
