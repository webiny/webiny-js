import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import type { FileUploadRequestDto } from "~/api/domain/FileUploadRequest.js";

type FileUploadRequestValues = Omit<FileUploadRequestDto, "id">;

/** An upload request to and from the CMS entry it is stored in, under its id. */
export class FileUploadRequestEntryMapper {
    static toFileUploadRequest(entry: CmsEntry): FileUploadRequest {
        const values = entry.values as FileUploadRequestValues;
        return FileUploadRequest.fromStored({ ...values, id: entry.entryId });
    }

    static toValues(request: FileUploadRequest): CmsEntryValues {
        const { id: _id, ...values } = request.toDto();
        return values;
    }
}
