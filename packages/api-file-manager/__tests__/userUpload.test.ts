import { describe, expect, it } from "vitest";
import { createHash } from "crypto";
import type { Container } from "@webiny/di";
import useGqlHandler, { defaultIdentity } from "~tests/utils/useGqlHandler";
import type { HandlerParams } from "~tests/utils/useGqlHandler";
import { UserUploadPurpose } from "~/exports/api/file-manager/userUpload.js";
import { GetUploadPayloadUseCase } from "~/features/upload/GetUploadPayload/index.js";
import type { FileData } from "~/features/upload/types.js";
import type { FileManagerSettings } from "~/domain/settings/types.js";
import type { GetUploadPayloadUseCase as Payload } from "~/features/upload/GetUploadPayload/index.js";
import { UserUploadDeliveryMetadata } from "~/features/userUpload/DeliveryMetadata/abstractions.js";
import { Result } from "@webiny/feature/api";

const GET_USER_UPLOAD_PAYLOAD = /* GraphQL */ `
    query GetUserUploadPayload($data: FmUserUploadInput!) {
        fileManager {
            getUserUploadPayload(data: $data) {
                data {
                    data
                    file {
                        id
                        key
                        name
                        type
                        size
                        url
                    }
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

class PhotoPurpose implements UserUploadPurpose.Interface {
    readonly name = "photo";
    readonly temporary = false;
    readonly maxFileSize = 1000;

    accepts(type: string): boolean {
        return type.startsWith("image/");
    }
}

class NotesPurpose implements UserUploadPurpose.Interface {
    readonly name = "notes";
    readonly temporary = true;
    readonly maxFileSize = 2000;

    accepts(type: string): boolean {
        return type === "text/plain";
    }
}

interface PayloadCall {
    file: FileData;
    settings: FileManagerSettings;
    options: Payload.Options | undefined;
}

/*
 * The storage side: the S3 and standalone packages each implement it. This one records what it was
 * asked for, so the tests read the key and the limits the use case chose.
 */
const setup = (params: HandlerParams = {}) => {
    const calls: PayloadCall[] = [];
    const deliveryMetadata: FileData[] = [];

    const register = (container: Container) => {
        container.register(
            UserUploadPurpose.createImplementation({
                implementation: PhotoPurpose,
                dependencies: []
            })
        );
        container.register(
            UserUploadPurpose.createImplementation({
                implementation: NotesPurpose,
                dependencies: []
            })
        );
        container.registerInstance(UserUploadDeliveryMetadata, {
            async write(file: FileData) {
                deliveryMetadata.push(file);
                return Result.ok();
            },
            async delete() {
                return Result.ok();
            }
        });
        container.registerInstance(GetUploadPayloadUseCase, {
            async execute(
                file: FileData,
                settings: FileManagerSettings,
                options?: Payload.Options
            ) {
                calls.push({ file, settings, options });
                return { data: { url: "https://storage.test/upload" }, file };
            }
        });
    };

    const handler = useGqlHandler({ ...params, plugins: [register] });

    const getUserUploadPayload = async (data: Record<string, unknown>) => {
        const [body] = await handler.invoke({
            body: { query: GET_USER_UPLOAD_PAYLOAD, variables: { data } }
        });
        return body.data.fileManager.getUserUploadPayload;
    };

    return {
        calls,
        deliveryMetadata,
        getUserUploadPayload,
        invoke: handler.invoke,
        updateSettings: handler.updateSettings
    };
};

const ownerOf = (identityId: string) => {
    const hash = createHash("sha256").update(identityId).digest("hex");
    return hash.slice(0, 16);
};

const today = () => new Date().toISOString().slice(0, 10);

describe("getUserUploadPayload", () => {
    it("puts a permanent upload in the caller's folder for the purpose", async () => {
        const { calls, getUserUploadPayload } = setup();

        const response = await getUserUploadPayload({
            purpose: "photo",
            name: "me.png",
            type: "image/png",
            size: 500
        });

        const owner = ownerOf(defaultIdentity.id);
        const key = response.data.file.key;
        expect(response.error).toBeNull();
        expect(key).toMatch(new RegExp(`^uploads/${owner}/photo/[a-z0-9]+/me\\.png$`));
        expect(response.data.data).toEqual({ url: "https://storage.test/upload" });
        expect(calls[0].file.key).toBe(key);
        // Delivered like any other file: File Manager's URL prefix, then the key.
        expect(response.data.file.url.endsWith(key)).toBe(true);
    });

    // Asset delivery decodes the path with `decodeURI`, which leaves `%23` and `%3F` encoded.
    it("keeps `#`, `?` and `%` out of a permanent upload's key and URL", async () => {
        const { getUserUploadPayload } = setup();

        const response = await getUserUploadPayload({
            purpose: "photo",
            name: "me#1?v=2%.png",
            type: "image/png",
            size: 500
        });

        const file = response.data.file;
        expect(file.key).toMatch(/\/me1v=2\.png$/);
        expect(file.url).not.toMatch(/[#?%]/);
        expect(file.name).toBe("me#1?v=2%.png");
    });

    // Asset delivery finds a file by URL only through its metadata.
    it("writes the delivery metadata of a permanent upload, and not of a temporary one", async () => {
        const { deliveryMetadata, getUserUploadPayload } = setup();

        const photo = await getUserUploadPayload({
            purpose: "photo",
            name: "me.png",
            type: "image/png",
            size: 500
        });
        await getUserUploadPayload({
            purpose: "notes",
            name: "notes.txt",
            type: "text/plain",
            size: 500
        });

        expect(deliveryMetadata.map(file => file.key)).toEqual([photo.data.file.key]);
    });

    it("puts a temporary upload in the caller's folder for the day", async () => {
        const { getUserUploadPayload } = setup();

        const response = await getUserUploadPayload({
            purpose: "notes",
            name: "notes.txt",
            type: "text/plain",
            size: 500
        });

        const owner = ownerOf(defaultIdentity.id);
        const key = response.data.file.key;
        expect(response.error).toBeNull();
        expect(key).toMatch(new RegExp(`^tmp/${today()}/${owner}/[a-z0-9]+/notes\\.txt$`));
        // A temporary file is never delivered by URL.
        expect(response.data.file.url).toBeNull();
    });

    // The storage enforces the purpose's limit too, not only this check.
    it("passes the purpose's size limit to the storage", async () => {
        const { calls, getUserUploadPayload } = setup();

        await getUserUploadPayload({
            purpose: "photo",
            name: "me.png",
            type: "image/png",
            size: 1
        });

        expect(calls[0].options).toEqual({ maxFileSize: 1000 });
    });

    it("refuses a size outside File Manager's own limits", async () => {
        const { calls, getUserUploadPayload, updateSettings } = setup();
        await updateSettings({ data: { uploadMinFileSize: 100, uploadMaxFileSize: 600 } });

        const tooSmall = await getUserUploadPayload({
            purpose: "photo",
            name: "me.png",
            type: "image/png",
            size: 50
        });
        const tooBig = await getUserUploadPayload({
            purpose: "photo",
            name: "me.png",
            type: "image/png",
            size: 800
        });

        expect(tooSmall.error.code).toBe("FileManager/UserUpload/ValidationError");
        expect(tooBig.error.code).toBe("FileManager/UserUpload/ValidationError");
        expect(calls).toEqual([]);
    });

    it("needs no File Manager permission", async () => {
        const { getUserUploadPayload } = setup({ permissions: [] });

        const response = await getUserUploadPayload({
            purpose: "photo",
            name: "me.png",
            type: "image/png",
            size: 500
        });

        expect(response.error).toBeNull();
        expect(response.data.file.key).toMatch(/^uploads\//);
    });

    it("refuses an anonymous caller", async () => {
        const { calls, getUserUploadPayload } = setup({ identity: null });

        const response = await getUserUploadPayload({
            purpose: "photo",
            name: "me.png",
            type: "image/png",
            size: 500
        });

        expect(response.data).toBeNull();
        expect(response.error.code).toBe("Security/Identity/NotAuthenticated");
        expect(calls).toEqual([]);
    });

    it.each([
        ["an unknown purpose", { purpose: "resume", name: "cv.pdf", type: "application/pdf" }],
        [
            "a type the purpose does not accept",
            { purpose: "photo", name: "a.txt", type: "text/plain" }
        ],
        ["a type guessed from the name", { purpose: "photo", name: "a.txt" }]
    ])("refuses %s", async (_, input) => {
        const { calls, getUserUploadPayload } = setup();

        const response = await getUserUploadPayload({ size: 500, ...input });

        expect(response.data).toBeNull();
        expect(response.error.code).toBe("FileManager/UserUpload/ValidationError");
        expect(calls).toEqual([]);
    });

    it.each([0, 1001])("refuses a size of %s bytes", async size => {
        const { calls, getUserUploadPayload } = setup();

        const response = await getUserUploadPayload({
            purpose: "photo",
            name: "me.png",
            type: "image/png",
            size
        });

        expect(response.error.code).toBe("FileManager/UserUpload/ValidationError");
        expect(calls).toEqual([]);
    });

    // The client can't choose where the file goes: the input has no key, prefix or id.
    it("does not take a key from the client", async () => {
        const { calls, invoke } = setup();

        const [body] = await invoke({
            body: {
                query: GET_USER_UPLOAD_PAYLOAD,
                variables: {
                    data: {
                        purpose: "photo",
                        name: "me.png",
                        type: "image/png",
                        size: 500,
                        keyPrefix: "uploads/someone-else/photo"
                    }
                }
            }
        });

        expect(body.errors[0].message).toContain("keyPrefix");
        expect(calls).toEqual([]);
    });
});
