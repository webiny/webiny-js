import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";
import type { StoredAuthorizationRequestDto } from "~/api/domain/types.js";

type AuthorizationRequestValues = Omit<StoredAuthorizationRequestDto, "id">;

/** An `/oauth/authorize` request to and from the CMS entry it is stored in, under its id. */
export class AuthorizationRequestEntryMapper {
    static toAuthorizationRequest(entry: CmsEntry): AuthorizationRequest {
        const values = entry.values as AuthorizationRequestValues;
        return AuthorizationRequest.fromStored({ ...values, id: entry.entryId });
    }

    static toValues(request: AuthorizationRequest): CmsEntryValues {
        const { id: _id, ...values } = request.toDto();
        return values;
    }
}
