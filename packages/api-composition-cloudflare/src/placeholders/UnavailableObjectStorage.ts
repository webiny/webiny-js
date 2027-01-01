import { ObjectStorage } from "@webiny/api-object-storage";
import { NotOnCloudflareYetError } from "./NotOnCloudflareYetError.js";

const UPLOADS = "File uploads are";

// Nothing can be stored, so nothing is found and there is nothing to delete.
class UnavailableObjectStorageImpl implements ObjectStorage.Interface {
    async put(): Promise<void> {
        throw new NotOnCloudflareYetError(UPLOADS);
    }

    async putIfAbsent(): Promise<boolean> {
        throw new NotOnCloudflareYetError(UPLOADS);
    }

    async get(): Promise<Buffer | null> {
        return null;
    }

    async getStream(): Promise<AsyncIterable<Uint8Array> | null> {
        return null;
    }

    async getSize(): Promise<number | null> {
        return null;
    }

    async delete(): Promise<void> {}

    async deletePrefix(): Promise<void> {}

    async hasPrefix(): Promise<boolean> {
        return false;
    }

    async createMultipartUpload(): Promise<string> {
        throw new NotOnCloudflareYetError(UPLOADS);
    }

    async uploadPart(): Promise<string> {
        throw new NotOnCloudflareYetError(UPLOADS);
    }

    async completeMultipartUpload(): Promise<void> {
        throw new NotOnCloudflareYetError(UPLOADS);
    }

    async abortMultipartUploads(): Promise<number> {
        return 0;
    }
}

export const UnavailableObjectStorage = ObjectStorage.createImplementation({
    implementation: UnavailableObjectStorageImpl,
    dependencies: []
});
