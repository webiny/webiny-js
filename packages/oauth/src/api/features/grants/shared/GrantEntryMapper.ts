import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { Grant } from "~/api/domain/Grant.js";
import type { StoredGrantDto } from "~/api/domain/types.js";

// The identity's id is stored on its own too, so grants can be listed by identity.
type GrantValues = Omit<StoredGrantDto, "id"> & { identityId: string };

/** A grant to and from the CMS entry it is stored in, under the grant's id. */
export class GrantEntryMapper {
    static toGrant(entry: CmsEntry): Grant {
        const { identityId: _identityId, ...values } = entry.values as GrantValues;
        return Grant.fromStored({ ...values, id: entry.entryId });
    }

    static toValues(grant: Grant): CmsEntryValues {
        const { id: _id, ...values } = grant.toDto();
        const stored: GrantValues = { ...values, identityId: grant.identity.id };
        return stored;
    }
}
