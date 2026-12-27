import { StorageTransform } from "../abstractions/StorageTransform.js";
import { WebinyError } from "@webiny/error";
import { StorageCompression } from "../abstractions/StorageCompression.js";
import { CompressedValue } from "~/domain/contentEntry/CompressedValue.js";
import type { CompressedData } from "~/domain/contentEntry/CompressedValue.js";

class LongTextStorageTransformImpl implements StorageTransform.Interface<
    string | string[],
    CompressedData
> {
    public readonly fieldType = "long-text";

    public constructor(private readonly compression: StorageCompression.Interface) {}

    public async fromStorage({
        field,
        value: storageValue
    }: StorageTransform.FromStorageParams<
        string | string[],
        CompressedData
    >): StorageTransform.FromStorageResponse<string | string[]> {
        const typeOf = typeof storageValue;
        if (
            !storageValue ||
            typeOf === "string" ||
            typeOf === "number" ||
            Array.isArray(storageValue) === true
        ) {
            return storageValue as unknown as string | string[];
        } else if (typeOf !== "object") {
            throw new WebinyError(
                `LongText value received in "fromStorage" function is not an object in field "${field.storageId}" - ${field.fieldId}.`
            );
        }

        try {
            const compressed = CompressedValue.parse(storageValue as unknown as CompressedData);
            if (!compressed) {
                return await this.compression.decompress<string>(storageValue);
            }
            return (await compressed.decompress(this.compression)) as string | string[];
        } catch (ex) {
            console.log("Error while transforming long-text.");
            console.log(ex.message);
            return "";
        }
    }

    public async toStorage({
        value: initialValue
    }: StorageTransform.ToStorageParams<
        string | string[],
        CompressedData
    >): StorageTransform.ToStorageResponse<CompressedData> {
        const isEmpty = initialValue === null || initialValue === undefined;
        if (isEmpty || !this.compression.isEnabled()) {
            return initialValue as unknown as CompressedData;
        }
        if (typeof initialValue === "object" && CompressedValue.parse(initialValue)) {
            return initialValue as unknown as CompressedData;
        }
        const compressed = await CompressedValue.fromText(initialValue, this.compression);
        return compressed.toStored();
    }
}

export const LongTextStorageTransform = StorageTransform.createImplementation({
    implementation: LongTextStorageTransformImpl,
    dependencies: [StorageCompression]
});
