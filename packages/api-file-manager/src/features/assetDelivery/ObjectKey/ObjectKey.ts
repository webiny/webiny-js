import {
    ObjectKey as ObjectKeyAbstraction,
    type IObjectKey,
    type IObjectKeyInstance
} from "./abstractions.js";
import { FileObjectKey } from "~/domain/file/FileObjectKey.js";

class ObjectKeyImpl implements IObjectKey {
    public from(key: string): IObjectKeyInstance {
        return FileObjectKey.from(key);
    }
}

export const ObjectKey = ObjectKeyAbstraction.createImplementation({
    implementation: ObjectKeyImpl,
    dependencies: []
});
