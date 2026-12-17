import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { UserAfterUpdateEvent } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { UserAfterUpdateEventHandler } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { UserAfterDeleteEvent } from "@webiny/api-core/features/users/DeleteUser/index.js";
import { UserAfterDeleteEventHandler } from "@webiny/api-core/features/users/DeleteUser/index.js";
import { FindUserRecordsUseCase } from "@webiny/api-core/features/users/FindUserRecords/index.js";
import { UserStorageError } from "@webiny/api-core/features/users/shared/errors.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import type { FolderPrefix } from "~/domain/file/FolderPrefix.js";
import { UserUploadOwner } from "~/domain/userUpload/UserUploadOwner.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { UserUploadPurpose } from "~/features/userUpload/UserUploadPurpose/index.js";
import { UserUploadDeliveryMetadataImplementation } from "~/features/userUpload/DeliveryMetadata/UserUploadDeliveryMetadata.js";
import { DeletePermanentUserUploadUseCaseImplementation } from "~/features/userUpload/DeletePermanentUserUpload/DeletePermanentUserUploadUseCase.js";
import { AvatarUploadFeature } from "~/features/userUpload/Avatar/feature.js";

const USER_ID = "user-1";
const ADMIN_ID = "admin-1";
const OTHER_ID = "user-2";

const ownerOf = (identityId: string) => {
    const owner = UserUploadOwner.fromIdentityId(identityId);
    return owner.toString();
};

const USER = ownerOf(USER_ID);
const UPLOADED = `uploads/${USER}/avatar/abc123/me.png`;
const UPLOADED_AGAIN = `uploads/${USER}/avatar/def456/me-too.png`;
const FILE_MANAGER_ID = "65a1b2c3d4e5f6a7b8c9d0e1";

const userWith = (avatarId: string | null, tenant = "root"): AdminUser => {
    const avatar = avatarId
        ? { id: avatarId, src: `https://example.test/files/${avatarId}` }
        : null;
    return { id: USER_ID, tenant, email: "user@example.test", avatar } as AdminUser;
};

interface StoredMetadata {
    id: string;
    tenant: string;
    bucketKey: string;
}

const metadataFor = (id: string, key: string, tenant = "root"): StoredMetadata => {
    return { id, tenant, bucketKey: `tenants/${tenant}/files/${key}` };
};

interface SetupParams {
    deleteFails?: boolean;
    actingAs?: string;
    otherRecords?: AdminUser[];
    // Records from before the user-to-tenant index, found only by an exhaustive lookup.
    unindexedRecords?: AdminUser[];
    recordsLookupFails?: boolean;
}

const createSetup = (params: SetupParams = {}) => {
    const deleted: string[] = [];
    const errors: unknown[] = [];
    const metadata = new Map<string, StoredMetadata>();

    const storage = {
        async deletePrefix(prefix: FolderPrefix) {
            if (params.deleteFails) {
                const cause = new Error("S3 is down");
                const error = new FilePersistenceError(cause);
                return Result.fail(error);
            }
            deleted.push(prefix.toString());
            return Result.ok();
        }
    };
    const keyValueStore = {
        async get(key: string) {
            return Result.ok(metadata.get(key) ?? null);
        },
        async set(key: string, value: StoredMetadata) {
            metadata.set(key, value);
            return Result.ok();
        },
        async delete(key: string) {
            metadata.delete(key);
            return Result.ok();
        }
    };
    const tenantContext = {
        getTenant() {
            return { id: "root" };
        }
    };
    const identityContext = {
        getIdentity() {
            return { id: params.actingAs ?? USER_ID };
        }
    };
    const findUserRecords = {
        async execute(_id: string, options?: FindUserRecordsUseCase.Options) {
            if (params.recordsLookupFails) {
                const cause = new Error("DynamoDB is down");
                const error = new UserStorageError(cause);
                return Result.fail(error);
            }
            const indexed = params.otherRecords ?? [];
            const unindexed = options?.exhaustive ? (params.unindexedRecords ?? []) : [];
            return Result.ok([...indexed, ...unindexed]);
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
        GlobalKeyValueStore,
        keyValueStore as unknown as GlobalKeyValueStore.Interface
    );
    container.registerInstance(TenantContext, tenantContext as unknown as TenantContext.Interface);
    container.registerInstance(
        IdentityContext,
        identityContext as unknown as IdentityContext.Interface
    );
    container.registerInstance(
        FindUserRecordsUseCase,
        findUserRecords as unknown as FindUserRecordsUseCase.Interface
    );
    container.registerInstance(Logger, logger as unknown as Logger.Interface);
    container.register(UserUploadDeliveryMetadataImplementation);
    container.register(DeletePermanentUserUploadUseCaseImplementation);
    AvatarUploadFeature.register(container);

    const store = (id: string, key: string, tenant?: string) => {
        const record = metadataFor(id, key, tenant);
        metadata.set(`FileManager/File/${id}/Metadata`, record);
    };
    const hasMetadata = (id: string) => metadata.has(`FileManager/File/${id}/Metadata`);

    const [updateHandler] = container.resolveAll(UserAfterUpdateEventHandler);
    const update = async (from: string | null, to: string | null) => {
        const event = new UserAfterUpdateEvent({
            originalUser: userWith(from),
            updatedUser: userWith(to),
            input: {}
        });
        await updateHandler.handle(event);
    };

    const [deleteHandler] = container.resolveAll(UserAfterDeleteEventHandler);
    const deleteUser = async (avatarId: string | null) => {
        const user = userWith(avatarId);
        const event = new UserAfterDeleteEvent({ user });
        await deleteHandler.handle(event);
    };

    return {
        deleted,
        errors,
        store,
        hasMetadata,
        update,
        deleteUser,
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
        const { deleted, hasMetadata, store, update } = createSetup();
        store("abc123", UPLOADED);

        await update(UPLOADED, UPLOADED_AGAIN);

        // The file's whole folder, with the resized copies asset delivery wrote beside it.
        expect(deleted).toEqual([`uploads/${USER}/avatar/abc123/`]);
        // Its delivery metadata goes too, by the file id in the key.
        expect(hasMetadata("abc123")).toBe(false);
    });

    it("deletes the old uploaded avatar when the avatar is removed", async () => {
        const { deleted, store, update } = createSetup();
        store("abc123", UPLOADED);

        await update(UPLOADED, null);

        expect(deleted).toEqual([`uploads/${USER}/avatar/abc123/`]);
    });

    it("deletes an avatar an admin uploaded, when that admin replaces it", async () => {
        const key = `uploads/${ownerOf(ADMIN_ID)}/avatar/abc123/me.png`;
        const { deleted, store, update } = createSetup({ actingAs: ADMIN_ID });
        store("abc123", key);

        await update(key, UPLOADED_AGAIN);

        expect(deleted).toEqual([`uploads/${ownerOf(ADMIN_ID)}/avatar/abc123/`]);
    });

    it("keeps the avatar when it did not change", async () => {
        const { deleted, store, update } = createSetup();
        store("abc123", UPLOADED);

        await update(UPLOADED, UPLOADED);

        expect(deleted).toEqual([]);
    });

    it("leaves an avatar picked from File Manager alone", async () => {
        const { deleted, hasMetadata, store, update } = createSetup();
        store(FILE_MANAGER_ID, `${FILE_MANAGER_ID}/me.png`);

        await update(FILE_MANAGER_ID, UPLOADED);

        expect(deleted).toEqual([]);
        expect(hasMetadata(FILE_MANAGER_ID)).toBe(true);
    });

    it("leaves another purpose's upload alone", async () => {
        const key = `uploads/${USER}/photo/abc123/me.png`;
        const { deleted, store, update } = createSetup();
        store("abc123", key);

        await update(key, UPLOADED);

        expect(deleted).toEqual([]);
    });

    // The `avatar` field takes any value, so a user can copy someone else's avatar key into it.
    it("leaves another user's avatar alone", async () => {
        const key = `uploads/${ownerOf(OTHER_ID)}/avatar/abc123/them.png`;
        const { deleted, hasMetadata, store, update } = createSetup();
        store("abc123", key);

        await update(key, null);

        expect(deleted).toEqual([]);
        expect(hasMetadata("abc123")).toBe(true);
    });

    // A key in the user's own folder, but carrying a File Manager file's id.
    it("leaves a File Manager file alone when its id is put in an avatar key", async () => {
        const forged = `uploads/${USER}/avatar/${FILE_MANAGER_ID}/a.png`;
        const { deleted, errors, hasMetadata, store, update } = createSetup();
        store(FILE_MANAGER_ID, `${FILE_MANAGER_ID}/report.pdf`);

        await update(forged, null);

        expect(deleted).toEqual([]);
        expect(hasMetadata(FILE_MANAGER_ID)).toBe(true);
        expect(errors).toHaveLength(1);
    });

    it("leaves another tenant's metadata alone", async () => {
        const { deleted, hasMetadata, store, update } = createSetup();
        store("abc123", UPLOADED, "other-tenant");

        await update(UPLOADED, null);

        expect(deleted).toEqual([]);
        expect(hasMetadata("abc123")).toBe(true);
    });

    // Linking the user to another tenant copied the avatar into that tenant's record.
    it("keeps the avatar while the user's record in another tenant shows it", async () => {
        const otherRecords = [userWith(UPLOADED, "tenant-b")];
        const { deleted, errors, hasMetadata, store, update } = createSetup({ otherRecords });
        store("abc123", UPLOADED);

        await update(UPLOADED, UPLOADED_AGAIN);

        expect(deleted).toEqual([]);
        expect(hasMetadata("abc123")).toBe(true);
        expect(errors).toEqual([]);
    });

    it("keeps the avatar while a record outside the user-to-tenant index shows it", async () => {
        const unindexedRecords = [userWith(UPLOADED, "tenant-b")];
        const { deleted, store, update } = createSetup({ unindexedRecords });
        store("abc123", UPLOADED);

        await update(UPLOADED, UPLOADED_AGAIN);

        expect(deleted).toEqual([]);
    });

    it("deletes the avatar when the other tenant's record shows a different one", async () => {
        const otherRecords = [userWith(UPLOADED_AGAIN, "tenant-b")];
        const { deleted, store, update } = createSetup({ otherRecords });
        store("abc123", UPLOADED);

        await update(UPLOADED, null);

        expect(deleted).toEqual([`uploads/${USER}/avatar/abc123/`]);
    });

    it("keeps the avatar when the user's other records can't be read", async () => {
        const { deleted, errors, hasMetadata, store, update } = createSetup({
            recordsLookupFails: true
        });
        store("abc123", UPLOADED);

        await update(UPLOADED, UPLOADED_AGAIN);

        expect(deleted).toEqual([]);
        expect(hasMetadata("abc123")).toBe(true);
        expect(errors).toHaveLength(1);
    });

    it("logs a failed delete instead of failing the update", async () => {
        const { deleted, errors, hasMetadata, store, update } = createSetup({ deleteFails: true });
        store("abc123", UPLOADED);

        await update(UPLOADED, UPLOADED_AGAIN);

        expect(deleted).toEqual([]);
        // The file is still there, so its metadata stays too.
        expect(hasMetadata("abc123")).toBe(true);
        expect(errors).toHaveLength(1);
    });
});

describe("Deleting a deleted user's avatar", () => {
    it("deletes the uploaded avatar, when an admin deletes the user", async () => {
        const { deleted, hasMetadata, store, deleteUser } = createSetup({ actingAs: ADMIN_ID });
        store("abc123", UPLOADED);

        await deleteUser(UPLOADED);

        expect(deleted).toEqual([`uploads/${USER}/avatar/abc123/`]);
        expect(hasMetadata("abc123")).toBe(false);
    });

    it("keeps the avatar while the user's record in another tenant shows it", async () => {
        const otherRecords = [userWith(UPLOADED, "tenant-b")];
        const { deleted, hasMetadata, store, deleteUser } = createSetup({
            actingAs: ADMIN_ID,
            otherRecords
        });
        store("abc123", UPLOADED);

        await deleteUser(UPLOADED);

        expect(deleted).toEqual([]);
        expect(hasMetadata("abc123")).toBe(true);
    });

    it("keeps the avatar while a record outside the user-to-tenant index shows it", async () => {
        const unindexedRecords = [userWith(UPLOADED, "tenant-b")];
        const { deleted, store, deleteUser } = createSetup({
            actingAs: ADMIN_ID,
            unindexedRecords
        });
        store("abc123", UPLOADED);

        await deleteUser(UPLOADED);

        expect(deleted).toEqual([]);
    });

    it("leaves an avatar picked from File Manager alone", async () => {
        const { deleted, deleteUser } = createSetup({ actingAs: ADMIN_ID });

        await deleteUser(FILE_MANAGER_ID);

        expect(deleted).toEqual([]);
    });
});
