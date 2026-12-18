import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { UserAfterUpdateEvent } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { UserBeforeUpdateEvent } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { UserBeforeUpdateEventHandler } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { UserBeforeCreateEvent } from "@webiny/api-core/features/users/CreateUser/index.js";
import { UserBeforeCreateEventHandler } from "@webiny/api-core/features/users/CreateUser/index.js";
import { UserAfterUpdateEventHandler } from "@webiny/api-core/features/users/UpdateUser/index.js";
import { UserAfterDeleteEvent } from "@webiny/api-core/features/users/DeleteUser/index.js";
import { UserAfterDeleteEventHandler } from "@webiny/api-core/features/users/DeleteUser/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { FileAlreadyExistsError } from "~/domain/file/errors.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import type { FolderPrefix } from "~/domain/file/FolderPrefix.js";
import { UserUploadOwner } from "~/domain/userUpload/UserUploadOwner.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { FileUrlPrefixProvider } from "~/features/file/FileUrlGenerator/abstractions.js";
import { UserUploadPurpose } from "~/features/userUpload/UserUploadPurpose/index.js";
import { UserUploadDeliveryMetadataImplementation } from "~/features/userUpload/DeliveryMetadata/UserUploadDeliveryMetadata.js";
import { DeletePermanentUserUploadUseCaseImplementation } from "~/features/userUpload/DeletePermanentUserUpload/DeletePermanentUserUploadUseCase.js";
import { MakeUserUploadPermanentUseCaseImplementation } from "~/features/userUpload/MakeUserUploadPermanent/MakeUserUploadPermanentUseCase.js";
import { CopyUserUploadFromTenantUseCaseImplementation } from "~/features/userUpload/CopyUserUploadFromTenant/CopyUserUploadFromTenantUseCase.js";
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
const TEMPORARY = `tmp/2026-12-17/${USER}/abc123/me.png`;
const KEPT = `uploads/${USER}/avatar/abc123/me.png`;
const URL_PREFIX = "https://api.example.test/files/";

const userWith = (avatarId: string | null): AdminUser => {
    const avatar = avatarId
        ? { id: avatarId, src: `https://example.test/files/${avatarId}` }
        : null;
    return { id: USER_ID, email: "user@example.test", avatar } as AdminUser;
};

interface StoredMetadata {
    id: string;
    tenant: string;
    bucketKey: string;
    contentType?: string;
    userUpload?: true;
}

const metadataFor = (id: string, key: string, tenant = "root"): StoredMetadata => {
    return { id, tenant, bucketKey: `tenants/${tenant}/files/${key}` };
};

interface SetupParams {
    deleteFails?: boolean;
    actingAs?: string;
    // The tenant the request runs in.
    tenant?: string;
    // Reading another tenant's files fails.
    otherTenantReadFails?: boolean;
    // Runs inside every storage read, for what another request does at that moment.
    duringRead?: () => void;
}

const createSetup = (params: SetupParams = {}) => {
    const deleted: string[] = [];
    const errors: unknown[] = [];
    const metadata = new Map<string, StoredMetadata>();
    const currentTenant = params.tenant ?? "root";
    const filesByTenant = new Map<string, Map<string, Buffer>>();
    const filesOf = (tenant: string) => {
        let tenantFiles = filesByTenant.get(tenant);
        if (!tenantFiles) {
            tenantFiles = new Map<string, Buffer>();
            filesByTenant.set(tenant, tenantFiles);
        }
        return tenantFiles;
    };
    const files = filesOf(currentTenant);

    const storage = {
        async read(key: string) {
            params.duringRead?.();
            const contents = files.get(key) ?? null;
            return Result.ok(contents);
        },
        async put(input: FileContentsStorage.PutInput) {
            if (files.has(input.key)) {
                return Result.fail(new FileAlreadyExistsError({ key: input.key }));
            }
            files.set(input.key, input.contents);
            return Result.ok();
        },
        async delete(key: string) {
            files.delete(key);
            return Result.ok();
        },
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
            return { id: currentTenant };
        }
    };
    const identityContext = {
        getIdentity() {
            return { id: params.actingAs ?? USER_ID, isAnonymous: () => false };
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
    container.registerInstance(Logger, logger as unknown as Logger.Interface);
    const getTenantById = {
        async execute(id: string) {
            return Result.ok({ id });
        }
    };
    container.registerInstance(
        GetTenantByIdUseCase,
        getTenantById as unknown as GetTenantByIdUseCase.Interface
    );
    // Another tenant's scope sees only that tenant's files.
    const tenantScopes = {
        async withTenant<R>(tenant: { id: string }, cb: (scope: unknown) => Promise<R>) {
            if (params.otherTenantReadFails && tenant.id !== currentTenant) {
                throw new Error("Tenant scope could not be built");
            }
            const scope = {
                resolve() {
                    return {
                        async read(key: string) {
                            return Result.ok(filesOf(tenant.id).get(key) ?? null);
                        }
                    };
                }
            };
            return cb(scope);
        }
    };
    container.registerInstance(TenantScopes, tenantScopes as unknown as TenantScopes.Interface);
    const urlPrefix = {
        async getPrefix() {
            return URL_PREFIX;
        }
    };
    container.registerInstance(
        FileUrlPrefixProvider,
        urlPrefix as unknown as FileUrlPrefixProvider.Interface
    );
    container.register(UserUploadDeliveryMetadataImplementation);
    container.register(DeletePermanentUserUploadUseCaseImplementation);
    container.register(MakeUserUploadPermanentUseCaseImplementation);
    container.register(CopyUserUploadFromTenantUseCaseImplementation);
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

    const [beforeUpdateHandler] = container.resolveAll(UserBeforeUpdateEventHandler);
    const saveAvatar = async (avatar: Record<string, any> | null) => {
        const updateData: Partial<AdminUser> = { avatar };
        const event = new UserBeforeUpdateEvent({ user: userWith(null), updateData, input: {} });
        await beforeUpdateHandler.handle(event);
        return updateData.avatar;
    };

    const [beforeCreateHandler] = container.resolveAll(UserBeforeCreateEventHandler);
    const createWithAvatar = async (avatar: Record<string, any>) => {
        const user = { ...userWith(null), avatar };
        const event = new UserBeforeCreateEvent({ user, input: {} as never });
        await beforeCreateHandler.handle(event);
        return user.avatar;
    };

    return {
        deleted,
        errors,
        files,
        filesOf,
        metadata,
        saveAvatar,
        createWithAvatar,
        store,
        hasMetadata,
        update,
        deleteUser,
        purpose: container.resolve(UserUploadPurpose)
    };
};

describe("Avatar upload purpose", () => {
    // An avatar that is never saved is deleted with the other temporary uploads.
    it("is temporary until the user is saved", () => {
        const { purpose } = createSetup();

        expect(purpose.name).toBe("avatar");
        expect(purpose.temporary).toBe(true);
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

    it("leaves an avatar picked from File Manager alone", async () => {
        const { deleted, deleteUser } = createSetup({ actingAs: ADMIN_ID });

        await deleteUser(FILE_MANAGER_ID);

        expect(deleted).toEqual([]);
    });
});

describe("Keeping an uploaded avatar when the user is saved", () => {
    const preview = { id: TEMPORARY, src: "blob:http://admin.example.test/preview" };

    it("moves the temporary file to the avatar folder and saves its URL", async () => {
        const { files, metadata, saveAvatar } = createSetup();
        files.set(TEMPORARY, Buffer.from("image"));

        const avatar = await saveAvatar(preview);

        expect(avatar).toEqual({ id: KEPT, src: URL_PREFIX + KEPT });
        expect([...files.keys()]).toEqual([KEPT]);
        // Asset delivery finds the file by this record from now on.
        expect(metadata.get("FileManager/File/abc123/Metadata")).toMatchObject({
            tenant: "root",
            bucketKey: `tenants/root/files/${KEPT}`,
            contentType: "image/png",
            userUpload: true
        });
    });

    it("keeps an avatar uploaded for a new user", async () => {
        const { files, createWithAvatar } = createSetup();
        files.set(TEMPORARY, Buffer.from("image"));

        const avatar = await createWithAvatar(preview);

        expect(avatar).toEqual({ id: KEPT, src: URL_PREFIX + KEPT });
    });

    // The user form keeps the value it sent, so saving it again sends the temporary key again.
    it("returns the same permanent file when the form is saved again", async () => {
        const { files, saveAvatar } = createSetup();
        files.set(TEMPORARY, Buffer.from("image"));

        await saveAvatar(preview);
        const again = await saveAvatar(preview);

        expect(again).toEqual({ id: KEPT, src: URL_PREFIX + KEPT });
    });

    // A double click on Save: the other save moved the file between this one's two reads.
    it("returns the permanent file when an overlapping save moved it first", async () => {
        const record = {
            id: "abc123",
            tenant: "root",
            bucketKey: `tenants/root/files/${KEPT}`
        };
        let metadata: Map<string, StoredMetadata> | undefined;
        const setup = createSetup({
            duringRead: () => {
                metadata?.set("FileManager/File/abc123/Metadata", record);
            }
        });
        metadata = setup.metadata;

        const avatar = await setup.saveAvatar(preview);

        expect(avatar).toEqual({ id: KEPT, src: URL_PREFIX + KEPT });
    });

    it("refuses a temporary upload of another user", async () => {
        const key = `tmp/2026-12-17/${ownerOf(OTHER_ID)}/abc123/them.png`;
        const { files, metadata, saveAvatar } = createSetup();
        files.set(key, Buffer.from("image"));

        await expect(saveAvatar({ id: key, src: "blob:x" })).rejects.toMatchObject({
            code: "FileManager/UserUpload/NotFound"
        });
        expect([...files.keys()]).toEqual([key]);
        expect(metadata.size).toBe(0);
    });

    // A temporary upload can come from another purpose, such as an AI chat attachment.
    it("refuses a temporary upload the avatar purpose does not accept", async () => {
        const key = `tmp/2026-12-17/${USER}/abc123/notes.pdf`;
        const { files, saveAvatar } = createSetup();
        files.set(key, Buffer.from("%PDF"));

        await expect(saveAvatar({ id: key, src: "blob:x" })).rejects.toMatchObject({
            code: "FileManager/UserUpload/ValidationError"
        });
        expect([...files.keys()]).toEqual([key]);
    });

    it("refuses a temporary upload that is gone", async () => {
        const { saveAvatar } = createSetup();

        await expect(saveAvatar(preview)).rejects.toMatchObject({
            code: "FileManager/UserUpload/NotFound"
        });
    });

    it("leaves a saved avatar and a File Manager file as they are", async () => {
        const { files, saveAvatar } = createSetup();
        const saved = { id: KEPT, src: URL_PREFIX + KEPT };
        const picked = { id: FILE_MANAGER_ID, src: "https://example.test/files/a.png" };

        const savedAfter = await saveAvatar(saved);
        const pickedAfter = await saveAvatar(picked);
        const noneAfter = await saveAvatar(null);

        expect(savedAfter).toEqual(saved);
        expect(pickedAfter).toEqual(picked);
        expect(noneAfter).toBeNull();
        expect(files.size).toBe(0);
    });
});

// Linking a user to another tenant creates a record there with the avatar of their first one.
describe("Copying an avatar another tenant stores", () => {
    const linked = { id: UPLOADED, src: URL_PREFIX + UPLOADED };
    const COPY = new RegExp(`^uploads/${USER}/avatar/(?!abc123/)[^/]+/me\\.png$`);

    const createInTenantB = (params: SetupParams = {}) => {
        const setup = createSetup({ tenant: "tenant-b", actingAs: ADMIN_ID, ...params });
        setup.filesOf("root").set(UPLOADED, Buffer.from("image"));
        setup.store("abc123", UPLOADED, "root");
        return setup;
    };

    it("gives the new record its own copy, under a new id", async () => {
        const { createWithAvatar, files, metadata } = createInTenantB();

        const avatar = await createWithAvatar(linked);

        const copyKey = avatar?.id as string;
        expect(copyKey).toMatch(COPY);
        expect(avatar?.src).toBe(URL_PREFIX + copyKey);
        expect(files.get(copyKey)).toEqual(Buffer.from("image"));
        const copyId = copyKey.split("/")[3];
        expect(metadata.get(`FileManager/File/${copyId}/Metadata`)).toMatchObject({
            tenant: "tenant-b",
            bucketKey: `tenants/tenant-b/files/${copyKey}`
        });
    });

    it("copies it when the avatar is saved on an existing record too", async () => {
        const { saveAvatar } = createInTenantB();

        const avatar = await saveAvatar(linked);

        expect(avatar?.id).toMatch(COPY);
    });

    // The bug: replacing the avatar in one tenant deleted the file the other tenant showed.
    it("leaves the first tenant's file alone when the copy is replaced", async () => {
        const { createWithAvatar, deleted, hasMetadata, update } = createInTenantB({
            actingAs: USER_ID
        });

        const avatar = await createWithAvatar(linked);
        const copyKey = avatar?.id as string;
        await update(copyKey, UPLOADED_AGAIN);

        const copyId = copyKey.split("/")[3];
        expect(deleted).toEqual([`uploads/${USER}/avatar/${copyId}/`]);
        expect(hasMetadata("abc123")).toBe(true);
    });

    it("keeps an avatar the tenant already stores as it is", async () => {
        const { createWithAvatar, files, store } = createSetup();
        store("abc123", UPLOADED);

        const avatar = await createWithAvatar(linked);

        expect(avatar).toEqual(linked);
        expect(files.size).toBe(0);
    });

    // The `avatar` field takes any value, so nobody's file is copied into a tenant through it.
    it("leaves another user's avatar alone", async () => {
        const key = `uploads/${ownerOf(OTHER_ID)}/avatar/abc123/them.png`;
        const { createWithAvatar, files, filesOf, store } = createSetup({ tenant: "tenant-b" });
        filesOf("root").set(key, Buffer.from("image"));
        store("abc123", key, "root");

        const avatar = await createWithAvatar({ id: key });

        expect(avatar).toEqual({ id: key });
        expect(files.size).toBe(0);
    });

    it("leaves a key no tenant stores alone", async () => {
        const { createWithAvatar, files } = createSetup({ tenant: "tenant-b" });

        const avatar = await createWithAvatar(linked);

        expect(avatar).toEqual(linked);
        expect(files.size).toBe(0);
    });

    it("stops the save when the other tenant's file can't be read", async () => {
        const { createWithAvatar } = createInTenantB({ otherTenantReadFails: true });

        await expect(createWithAvatar(linked)).rejects.toThrow();
    });
});
