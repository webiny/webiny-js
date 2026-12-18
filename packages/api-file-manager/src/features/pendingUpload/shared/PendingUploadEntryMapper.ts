import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";
import type { PendingUploadDto } from "~/domain/pendingUpload/types.js";

type PendingUploadValues = Omit<PendingUploadDto, "id">;

/** A pending upload to and from the CMS entry it is stored in, under its own id. */
export class PendingUploadEntryMapper {
    static toPendingUpload(entry: CmsEntry): PendingUpload {
        const values = entry.values as PendingUploadValues;
        return PendingUpload.fromStored({
            ...values,
            id: entry.entryId,
            completingAt: values.completingAt ?? null
        });
    }

    static toValues(upload: PendingUpload): CmsEntryValues {
        const { id: _id, ...values } = upload.toDto();
        return values;
    }
}
