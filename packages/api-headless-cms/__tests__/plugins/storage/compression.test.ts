import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { CompressionFeature } from "@webiny/utils/features/compression/feature.js";
import { StorageTransform } from "~/features/storage/abstractions/StorageTransform.js";
import { StorageCompressionConfig } from "~/features/storage/abstractions/StorageCompressionConfig.js";
import { StorageCompression } from "~/features/storage/StorageCompression.js";
import { LongTextStorageTransform } from "~/features/storage/fields/LongTextStorageTransform.js";
import { RichTextStorageTransform } from "~/features/storage/fields/RichTextStorageTransform.js";
import { JsonStorageTransform } from "~/features/storage/fields/JsonStorageTransform.js";

type TransformImplementation =
    | typeof LongTextStorageTransform
    | typeof RichTextStorageTransform
    | typeof JsonStorageTransform;

const createTransform = (
    implementation: TransformImplementation,
    config?: StorageCompressionConfig.Interface
) => {
    const container = new Container();
    CompressionFeature.register(container);
    container.register(StorageCompression);
    if (config) {
        container.registerInstance(StorageCompressionConfig, config);
    }
    container.register(implementation);
    return container.resolve(StorageTransform);
};

const params = (value: unknown) => {
    return { value, model: {}, field: {}, getStorageTransform: () => null } as any;
};

const roundTrip = async (transform: StorageTransform.Interface, value: unknown) => {
    const stored = await transform.toStorage(params(value));
    const read = await transform.fromStorage(params(stored));
    return { stored, read };
};

describe("storage compression of field values", () => {
    describe("without a compression config (DynamoDB)", () => {
        it("compresses a long text and reads it back", async () => {
            const transform = createTransform(LongTextStorageTransform);

            const { stored, read } = await roundTrip(transform, "Some long text");

            expect(stored).toMatchObject({ compression: "gzip" });
            expect(read).toBe("Some long text");
        });

        it("compresses a list of long texts and reads it back", async () => {
            const transform = createTransform(LongTextStorageTransform);

            const { stored, read } = await roundTrip(transform, ["first", "second"]);

            expect(stored).toMatchObject({ compression: "gzip" });
            expect(read).toEqual(["first", "second"]);
        });

        it("compresses rich text and json values", async () => {
            const richText = createTransform(RichTextStorageTransform);
            const json = createTransform(JsonStorageTransform);
            const value = { root: { children: [{ text: "Hello" }] } };

            const richTextResult = await roundTrip(richText, value);
            const jsonResult = await roundTrip(json, value);

            expect(richTextResult.stored).toMatchObject({ compression: "gzip" });
            expect(richTextResult.read).toEqual(value);
            expect(jsonResult.stored).toMatchObject({ compression: "gzip" });
            expect(jsonResult.read).toEqual(value);
        });
    });

    describe("with compression turned off (SQL storage)", () => {
        const config = { compress: false };

        it("stores a long text and a list of long texts as they are", async () => {
            const transform = createTransform(LongTextStorageTransform, config);

            const text = await roundTrip(transform, "Some long text");
            const list = await roundTrip(transform, ["first", "second"]);

            expect(text).toEqual({ stored: "Some long text", read: "Some long text" });
            expect(list).toEqual({ stored: ["first", "second"], read: ["first", "second"] });
        });

        it("stores a rich text value as it is", async () => {
            const transform = createTransform(RichTextStorageTransform, config);
            const value = { root: { children: [{ text: "Hello" }] } };

            const { stored, read } = await roundTrip(transform, value);

            expect(stored).toEqual(value);
            expect(read).toEqual(value);
        });

        it("stores json values that are not objects as they are", async () => {
            const transform = createTransform(JsonStorageTransform, config);

            expect(await roundTrip(transform, "plain string")).toEqual({
                stored: "plain string",
                read: "plain string"
            });
            expect(await roundTrip(transform, 42)).toEqual({ stored: 42, read: 42 });
            expect(await roundTrip(transform, [1, 2])).toEqual({ stored: [1, 2], read: [1, 2] });
        });

        it("still reads a compressed value", async () => {
            const compressing = createTransform(LongTextStorageTransform);
            const plain = createTransform(LongTextStorageTransform, config);

            const stored = await compressing.toStorage(params("Some long text"));

            expect(await plain.fromStorage(params(stored))).toBe("Some long text");
        });
    });
});
