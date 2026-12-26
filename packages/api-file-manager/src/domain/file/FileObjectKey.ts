import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";

/*
 * A file's key in the bucket, `tenants/<tenant>/files/<key>`, as asset delivery and the S3 threat
 * scan receive it. They need the file id from it, to find the file's delivery record.
 */
export class FileObjectKey {
    private constructor(private readonly bucketKey: string) {}

    static from(bucketKey: string): FileObjectKey {
        return new FileObjectKey(bucketKey);
    }

    /*
     * A File Manager file's key starts with its id: `<id>/<name>`. A user's permanent upload
     * carries it deeper: `uploads/<owner>/<purpose>/<id>/<name>`.
     */
    id(): string {
        const relativeKey = this.relativeKey();
        const uploadId = UserUploadFolder.permanentFileId(relativeKey);
        if (uploadId) {
            return uploadId;
        }
        const [id] = relativeKey.split("/");
        return id;
    }

    relativeKey(): string {
        return this.bucketKey.replace(/^tenants\/[^/]+\/files\//, "");
    }
}
