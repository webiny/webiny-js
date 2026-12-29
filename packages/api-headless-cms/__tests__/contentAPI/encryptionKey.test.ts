import crypto from "node:crypto";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { EncryptionConfig } from "@webiny/api-core/features/encryption/index.js";
import { useCategoryManageHandler } from "~tests/testHelpers/useCategoryManageHandler.js";
import { setupGroupAndModels } from "~tests/testHelpers/setup.js";

describe("Encryption key in CMS requests", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("should not derive the key when a request encrypts and decrypts nothing", async () => {
        const manager = useCategoryManageHandler({
            path: "manage",
            afterSetup: container => {
                container.registerInstance(EncryptionConfig, {
                    passphrase: "passphrase",
                    salt: "salt",
                    algorithm: "aes-256-gcm"
                });
            }
        });
        await setupGroupAndModels({ manager, models: ["category"] });
        const scrypt = vi.spyOn(crypto, "scryptSync");

        const [created] = await manager.createCategory({
            variables: {
                data: {
                    values: {
                        title: "Vegetables",
                        slug: "vegetables"
                    }
                }
            }
        });
        const [listed] = await manager.listCategories();

        expect(created.data.createCategory.error).toBeNull();
        expect(listed.data.listCategories.data).toHaveLength(1);
        expect(scrypt).not.toHaveBeenCalled();
    });
});
