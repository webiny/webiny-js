import crypto from "node:crypto";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { CompressionFeature } from "@webiny/utils/features/compression/feature.js";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import { EncryptionFeature } from "@webiny/api-core/features/encryption/feature.js";
import { EncryptionConfig } from "@webiny/api-core/features/encryption/index.js";
import { TextFieldTypes } from "~/features/modelBuilder/index.js";
import { StorageFeature } from "~/features/storage/feature.js";
import { StorageTransformRegistry } from "~/features/storage/index.js";

const createTransform = (passphrase: string | null) => {
    const container = new Container();
    CompressionFeature.register(container);
    StorageFeature.register(container);
    BuildParamsFeature.register(container);
    EncryptionFeature.register(container);
    container.registerInstance(EncryptionConfig, {
        passphrase,
        salt: "salt",
        algorithm: "aes-256-gcm"
    });
    const registry = container.resolve(StorageTransformRegistry);
    const transform = registry.get(TextFieldTypes.ENCRYPTED)!;

    const createParams = (value: string) => ({
        field: { storageId: "storageId", settings: {} } as any,
        model: {} as any,
        value,
        getStorageTransform: (fieldType: string) => registry.get(fieldType)!
    });

    return {
        toStorage: (value: string) => transform.toStorage(createParams(value)),
        fromStorage: (value: string) => transform.fromStorage(createParams(value))
    };
};

describe("Encrypted text storage transform", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should store the value encrypted and read it back", async () => {
        const transform = createTransform("passphrase");

        const stored = await transform.toStorage("secret value");
        const read = await transform.fromStorage(stored as string);

        expect(stored).not.toEqual("secret value");
        expect(read).toEqual("secret value");
    });

    it("should fail and not return plain text when the key can't be derived", async () => {
        const transform = createTransform("passphrase");
        vi.spyOn(crypto, "scryptSync").mockImplementation(() => {
            throw new Error("Key derivation failed.");
        });

        await expect(transform.toStorage("secret value")).rejects.toThrow("Key derivation failed.");
    });

    it("should store the value as it is when no passphrase is configured", async () => {
        const transform = createTransform(null);

        const stored = await transform.toStorage("secret value");

        expect(stored).toEqual("secret value");
    });
});
