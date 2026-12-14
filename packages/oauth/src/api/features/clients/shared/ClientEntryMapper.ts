import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { OAuthClient } from "~/api/domain/OAuthClient.js";
import type { StoredOAuthClientDto } from "~/api/domain/types.js";

type ClientValues = Omit<StoredOAuthClientDto, "id">;

/** A registered client to and from the CMS entry it is stored in, under its `client_id`. */
export class ClientEntryMapper {
    static toClient(entry: CmsEntry): OAuthClient {
        const values = entry.values as ClientValues;
        return OAuthClient.fromStored({ ...values, id: entry.entryId });
    }

    static toValues(client: OAuthClient): CmsEntryValues {
        const { id: _id, ...values } = client.toDto();
        return values;
    }
}
