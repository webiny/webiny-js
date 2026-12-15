import {
    ObjectKey as ObjectKeyAbstraction,
    type IObjectKey,
    type IObjectKeyInstance
} from "./abstractions.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";

class ObjectKeyInstance implements IObjectKeyInstance {
    public static create(bucketKey: string) {
        return new ObjectKeyInstance(bucketKey);
    }

    private constructor(private readonly bucketKey: string) {}

    /*
     * A File Manager file's key starts with its id: `<id>/<name>`. A user's permanent upload
     * carries it deeper: `uploads/<owner>/<purpose>/<id>/<name>`.
     */
    public id(): string {
        const relativeKey = this.relativeKey();
        const uploadId = UserUploadFolder.permanentFileId(relativeKey);
        if (uploadId) {
            return uploadId;
        }
        const [id] = relativeKey.split("/");
        return id;
    }

    public relativeKey(): string {
        return this.bucketKey.replace(/^tenants\/[^/]+\/files\//, "");
    }
}

class ObjectKeyImpl implements IObjectKey {
    public from(key: string): IObjectKeyInstance {
        return ObjectKeyInstance.create(key);
    }
}

export const ObjectKey = ObjectKeyAbstraction.createImplementation({
    implementation: ObjectKeyImpl,
    dependencies: []
});
