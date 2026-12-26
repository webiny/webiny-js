import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createHash } from "crypto";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { GetUserUploadContentsUseCase } from "~/features/userUpload/GetUserUploadContents/index.js";
import { GetUserUploadContentsUseCaseImplementation } from "~/features/userUpload/GetUserUploadContents/GetUserUploadContentsUseCase.js";

const ownerOf = (identityId: string) => {
    return createHash("sha256").update(identityId).digest("hex").slice(0, 16);
};

const ME = ownerOf("me");
const SOMEONE_ELSE = ownerOf("someone-else");

const createSetup = (params: { identityId?: string | null; readFails?: boolean } = {}) => {
    const objects = new Map<string, Buffer>();
    const reads: string[] = [];

    const storage = {
        async read(key: string) {
            reads.push(key);
            if (params.readFails) {
                return Result.fail(new FilePersistenceError(new Error("S3 is down")));
            }
            return Result.ok(objects.get(key) ?? null);
        }
    };

    const identityId = params.identityId === undefined ? "me" : params.identityId;
    const identityContext = {
        getIdentity() {
            if (identityId === null) {
                return { id: "anonymous", isAnonymous: () => true };
            }
            return { id: identityId, isAnonymous: () => false };
        }
    };

    const container = new Container();
    container.registerInstance(
        IdentityContext,
        identityContext as unknown as IdentityContext.Interface
    );
    container.registerInstance(
        FileContentsStorage,
        storage as unknown as FileContentsStorage.Interface
    );
    container.register(GetUserUploadContentsUseCaseImplementation);

    return {
        objects,
        reads,
        useCase: container.resolve(GetUserUploadContentsUseCase)
    };
};

describe("Get user upload contents", () => {
    it("reads a temporary file the caller uploaded", async () => {
        const { objects, useCase } = createSetup();
        const key = `tmp/2026-12-10/${ME}/6abf7a4ba0bdfd0002220a72/notes.txt`;
        objects.set(key, Buffer.from("hello"));

        const result = await useCase.execute({ key });

        expect(result.isOk()).toBe(true);
        expect(result.value.contents.toString()).toBe("hello");
    });

    it("reads a permanent file the caller uploaded", async () => {
        const { objects, useCase } = createSetup();
        const key = `uploads/${ME}/avatar/6abf7a4ba0bdfd0002220a72/me.png`;
        objects.set(key, Buffer.from("png"));

        const result = await useCase.execute({ key });

        expect(result.isOk()).toBe(true);
    });

    it("refuses another user's file without reading it", async () => {
        const { objects, reads, useCase } = createSetup();
        const key = `tmp/2026-12-10/${SOMEONE_ELSE}/6abf7a4ba0bdfd0002220a72/notes.txt`;
        objects.set(key, Buffer.from("secret"));

        const result = await useCase.execute({ key });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("FileManager/UserUpload/NotFound");
        expect(reads).toEqual([]);
    });

    it.each([
        "abc/notes.txt",
        `tmp/2026-12-10/${ME}/../${SOMEONE_ELSE}/x/notes.txt`,
        `uploads/${ME}/avatar`
    ])("refuses a key outside the caller's folder: %s", async key => {
        const { reads, useCase } = createSetup();

        const result = await useCase.execute({ key });

        expect(result.error?.code).toBe("FileManager/UserUpload/NotFound");
        expect(reads).toEqual([]);
    });

    it("fails as not found when the file was deleted", async () => {
        const { useCase } = createSetup();
        const key = `tmp/2026-12-01/${ME}/6abf7a4ba0bdfd0002220a72/notes.txt`;

        const result = await useCase.execute({ key });

        expect(result.error?.code).toBe("FileManager/UserUpload/NotFound");
    });

    it("refuses an anonymous caller", async () => {
        const { reads, useCase } = createSetup({ identityId: null });
        const key = `tmp/2026-12-10/${ME}/6abf7a4ba0bdfd0002220a72/notes.txt`;

        const result = await useCase.execute({ key });

        expect(result.error?.code).toBe("Security/Identity/NotAuthenticated");
        expect(reads).toEqual([]);
    });

    it("passes a storage failure on", async () => {
        const { useCase } = createSetup({ readFails: true });
        const key = `tmp/2026-12-10/${ME}/6abf7a4ba0bdfd0002220a72/notes.txt`;

        const result = await useCase.execute({ key });

        expect(result.error?.code).toBe("FileManager/File/PersistenceError");
    });
});
