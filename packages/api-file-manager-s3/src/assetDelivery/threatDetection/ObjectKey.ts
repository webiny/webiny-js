import { UserUploadFolder } from "@webiny/api-file-manager/domain/userUpload/UserUploadFolder.js";

export class ObjectKey {
    private bucketKey: string;

    static from(key: string) {
        return new ObjectKey(key);
    }

    private constructor(key: string) {
        this.bucketKey = key;
    }

    /*
     * A File Manager file's key starts with its id: `<id>/<name>`. A user's permanent upload
     * carries it deeper: `uploads/<owner>/<purpose>/<id>/<name>`.
     */
    id() {
        const relativeKey = this.relativeKey();
        const uploadId = UserUploadFolder.permanentFileId(relativeKey);
        if (uploadId) {
            return uploadId;
        }
        const [id] = relativeKey.split("/");
        return id;
    }

    relativeKey() {
        return this.bucketKey.replace(/^tenants\/[^/]+\/files\//, "");
    }
}
