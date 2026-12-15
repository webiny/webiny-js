import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { UserAfterUpdateEvent } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { UserAfterUpdateEventHandler } from "@webiny/api-core/features/users/UpdateUser/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import type { FolderPrefix } from "~/domain/file/FolderPrefix.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { UserUploadPurpose } from "~/features/userUpload/UserUploadPurpose/index.js";
import { UserUploadDeliveryMetadata } from "~/features/userUpload/DeliveryMetadata/abstractions.js";
import { AvatarUploadPurpose } from "~/features/userUpload/Avatar/AvatarUploadPurpose.js";
import { DeleteReplacedAvatarHandler } from "~/features/userUpload/Avatar/DeleteReplacedAvatarHandler.js";

const UPLOADED = "uploads/0123456789abcdef/avatar/abc123/me.png";
const UPLOADED_AGAIN = "uploads/0123456789abcdef/avatar/def456/me-too.png";

const userWith = (avatarId: string | null): AdminUser => {
    const avatar = avatarId
        ? { id: avatarId, src: `https://example.test/files/${avatarId}` }
        : null;
    return { id: "user-1", email: "user@example.test", avatar } as AdminUser;
};

const createSetup = (params: { deleteFails?: boolean } = {}) => {
    const deleted: string[] = [];
    const unregistered: string[] = [];
    const errors: unknown[] = [];

    const storage = {
        async deletePrefix(prefix: FolderPrefix) {
            const key = prefix.toString();
            if (params.deleteFails) {
                return Result.fail(new FilePersistenceError(new Error("S3 is down")));
            }
            deleted.push(key);
            return Result.ok();
        }
    };
    const deliveryMetadata = {
        async delete(fileId: string) {
            unregistered.push(fileId);
            return Result.ok();
        }
    };
    const logger = {
        error(details: unknown) {
            errors.push(details);
        }
    };

    const container = new Container();
    container.registerInstance(
        FileContentsStorage,
        storage as unknown as FileContentsStorage.Interface
    );
    container.registerInstance(
        UserUploadDeliveryMetadata,
        deliveryMetadata as unknown as UserUploadDeliveryMetadata.Interface
    );
    container.registerInstance(Logger, logger as unknown as Logger.Interface);
    container.register(AvatarUploadPurpose);
    container.register(DeleteReplacedAvatarHandler);

    const [handler] = container.resolveAll(UserAfterUpdateEventHandler);
    const update = async (from: string | null, to: string | null) => {
        const event = new UserAfterUpdateEvent({
            originalUser: userWith(from),
            updatedUser: userWith(to),
            input: {}
        });
        await handler.handle(event);
    };

    return {
        deleted,
        unregistered,
        errors,
        update,
        purpose: container.resolve(UserUploadPurpose)
    };
};

describe("Avatar upload purpose", () => {
    it("is permanent, so the avatar is delivered by URL", () => {
        const { purpose } = createSetup();

        expect(purpose.name).toBe("avatar");
        expect(purpose.temporary).toBe(false);
    });

    it.each(["image/png", "image/jpeg", "image/gif", "image/webp"])("accepts %s", type => {
        const { purpose } = createSetup();

        expect(purpose.accepts(type)).toBe(true);
    });

    // An SVG can carry a script, and it would be served from the API's own domain.
    it.each(["image/svg+xml", "text/html", "application/pdf"])("refuses %s", type => {
        const { purpose } = createSetup();

        expect(purpose.accepts(type)).toBe(false);
    });
});

describe("Deleting a replaced avatar", () => {
    it("deletes the old uploaded avatar when a new one is saved", async () => {
        const { deleted, unregistered, update } = createSetup();

        await update(UPLOADED, UPLOADED_AGAIN);

        // The file's whole folder, with the resized copies asset delivery wrote beside it.
        expect(deleted).toEqual(["uploads/0123456789abcdef/avatar/abc123/"]);
        // Its delivery metadata goes too, by the file id in the key.
        expect(unregistered).toEqual(["abc123"]);
    });

    it("deletes the old uploaded avatar when the avatar is removed", async () => {
        const { deleted, update } = createSetup();

        await update(UPLOADED, null);

        expect(deleted).toEqual(["uploads/0123456789abcdef/avatar/abc123/"]);
    });

    it("keeps the avatar when it did not change", async () => {
        const { deleted, update } = createSetup();

        await update(UPLOADED, UPLOADED);

        expect(deleted).toEqual([]);
    });

    it("leaves an avatar picked from File Manager alone", async () => {
        const { deleted, unregistered, update } = createSetup();

        await update("65a1b2c3d4e5f6a7b8c9d0e1", UPLOADED);

        expect(deleted).toEqual([]);
        expect(unregistered).toEqual([]);
    });

    it("leaves another purpose's upload alone", async () => {
        const { deleted, update } = createSetup();

        await update("uploads/0123456789abcdef/photo/abc123/me.png", UPLOADED);

        expect(deleted).toEqual([]);
    });

    it("logs a failed delete instead of failing the update", async () => {
        const { deleted, unregistered, errors, update } = createSetup({ deleteFails: true });

        await update(UPLOADED, UPLOADED_AGAIN);

        expect(deleted).toEqual([]);
        // The file is still there, so its metadata stays too.
        expect(unregistered).toEqual([]);
        expect(errors).toHaveLength(1);
    });
});
