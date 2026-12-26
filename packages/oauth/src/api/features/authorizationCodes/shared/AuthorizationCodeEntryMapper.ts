import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { AuthorizationCode } from "~/api/domain/AuthorizationCode.js";
import type { StoredAuthorizationCodeDto } from "~/api/domain/types.js";

type AuthorizationCodeValues = Omit<StoredAuthorizationCodeDto, "codeHash">;

/** An authorization code to and from the CMS entry it is stored in, under the hash of the code. */
export class AuthorizationCodeEntryMapper {
    static toAuthorizationCode(entry: CmsEntry): AuthorizationCode {
        const values = entry.values as AuthorizationCodeValues;
        return AuthorizationCode.fromStored({ ...values, codeHash: entry.entryId });
    }

    static toValues(code: AuthorizationCode): CmsEntryValues {
        const { codeHash: _codeHash, ...values } = code.toDto();
        return values;
    }
}
