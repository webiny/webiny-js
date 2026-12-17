import type { WebinyConfig } from "../../types.js";
import { Result } from "../../Result.js";
import type { HttpError } from "../../errors.js";
import { ApiError } from "../../errors.js";
import { NetworkError } from "../../errors.js";
import type { PresignedPostPayload } from "./fileManagerTypes.js";
import type { UploadProgress } from "./fileManagerTypes.js";
import { executeGraphQL } from "../executeGraphQL.js";
import { getFileSize } from "./utils/fileTypeDetection.js";
import { uploadWithPostPayload } from "./utils/uploadWithPostPayload.js";

export interface UploadUserFileParams {
    /** The upload purpose registered on the API, such as `avatar`. */
    purpose: string;
    file: Buffer | Blob | File;
    name: string;
    type: string;
    onProgress?: (progress: UploadProgress) => void;
    signal?: AbortSignal;
}

/** A file uploaded without File Manager. It has no File Manager record, only a key. */
export interface UserUploadedFile {
    id: string;
    key: string;
    name: string;
    type: string;
    size: number;
    /** Where a permanent file is delivered once uploaded. `null` for a temporary one. */
    url: string | null;
}

interface UserUploadPayloadResponse {
    data: PresignedPostPayload;
    file: UserUploadedFile;
}

const GET_USER_UPLOAD_PAYLOAD = /* GraphQL */ `
    query GetUserUploadPayload($data: FmUserUploadInput!) {
        fileManager {
            getUserUploadPayload(data: $data) {
                data {
                    data
                    file {
                        id
                        key
                        name
                        type
                        size
                        url
                    }
                }
                error {
                    message
                    code
                }
            }
        }
    }
`;

/**
 * Uploads a file for a purpose straight to storage, into the caller's own folder. The API picks
 * the key, and no File Manager record is created, so the file never shows in File Manager.
 */
// Not using createMethod: params include File/Buffer/Blob, onProgress callback, and AbortSignal — types Zod cannot validate.
export async function uploadUserFile(
    config: WebinyConfig,
    fetchFn: typeof fetch,
    params: UploadUserFileParams
): Promise<Result<UserUploadedFile, HttpError | ApiError | NetworkError>> {
    const { purpose, file, name, type, onProgress, signal } = params;
    const size = getFileSize(file);

    const result = await executeGraphQL(config, fetchFn, GET_USER_UPLOAD_PAYLOAD, {
        data: { purpose, name, type, size }
    });
    if (result.isFail()) {
        return Result.fail(result.error);
    }

    const response = result.value.fileManager.getUserUploadPayload;
    if (response.error) {
        return Result.fail(new ApiError(response.error.message, response.error.code));
    }

    const payload: UserUploadPayloadResponse = response.data;
    try {
        await uploadWithPostPayload(file, payload.data, { onProgress, signal });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return Result.fail(new NetworkError(message));
    }

    return Result.ok(payload.file);
}
