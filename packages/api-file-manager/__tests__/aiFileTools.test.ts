import { describe, expect, it, vi } from "vitest";
import type { Container } from "@webiny/di";
import { Container as DiContainer } from "@webiny/di";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { useToolHandler } from "~tests/utils/useToolHandler";
import { createMemoryStorage } from "~tests/utils/useToolHandler";
import { GetUploadPayloadUseCase } from "~/features/upload/GetUploadPayload/index.js";
import type { FileData } from "~/features/upload/types.js";
import type { FileManagerSettings } from "~/domain/settings/types.js";
import { FileManagerAiToolsFeature } from "~/features/ai/feature.js";
import { InlineFileContents } from "~/domain/file/InlineFileContents.js";
import { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { DeletePendingUploadRepository } from "~/features/pendingUpload/DeletePendingUpload/index.js";
import { Result } from "@webiny/feature/api";

const GRACE = { id: "grace", type: "admin", displayName: "Grace Hopper" };

/*
 * Storage's upload URL, as the S3 and standalone packages hand it out. Records the options, so a
 * test can see how long the URL was asked to stay valid.
 */
const createUploadPayloads = () => {
    const requested: { file: FileData; expiresIn: number | undefined }[] = [];

    const register = (container: Container) => {
        class FakeGetUploadPayloadUseCase implements GetUploadPayloadUseCase.Interface {
            async execute(
                file: FileData,
                _settings: FileManagerSettings,
                options: GetUploadPayloadUseCase.Options = {}
            ) {
                requested.push({ file, expiresIn: options.expiresIn });
                return {
                    data: {
                        url: "https://uploads.example.com/",
                        fields: { key: file.key, "Content-Type": file.type, policy: "it's-signed" }
                    },
                    file
                };
            }
        }

        container.register(
            GetUploadPayloadUseCase.createImplementation({
                implementation: FakeGetUploadPayloadUseCase,
                dependencies: []
            })
        );
    };

    return { requested, register };
};

const toBase64 = (text: string) => Buffer.from(text, "utf8").toString("base64");

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>`;

describe("File Manager AI tools", () => {
    it("offers the presigned upload tools to MCP only, and the rest everywhere", () => {
        const container = new DiContainer();
        FileManagerAiToolsFeature.register(container);

        const tools = container.resolveAll(AiSdkToolDefinition);
        const availability = Object.fromEntries(
            tools.map(tool => [tool.name, tool.availableIn ?? "everywhere"])
        );

        expect(availability).toEqual({
            listFiles: "everywhere",
            getFile: "everywhere",
            uploadFileInline: "everywhere",
            createFileUpload: ["mcp"],
            completeFileUpload: ["mcp"]
        });
        const readOnly = tools.filter(tool => tool.annotations?.readOnlyHint).map(t => t.name);
        expect(readOnly).toEqual(["listFiles", "getFile"]);
    });

    describe("uploadFileInline, listFiles and getFile", () => {
        it("stores a small SVG, which listFiles and getFile then return with its URL", async () => {
            const { callTool, updateSettings } = useToolHandler();
            await updateSettings({ data: { srcPrefix: "https://files.example.com/" } });

            const uploaded = await callTool("uploadFileInline", {
                name: "logo.svg",
                base64: toBase64(SVG),
                folderId: "brand"
            });

            expect(uploaded.error).toBeUndefined();
            expect(uploaded.data).toMatchObject({
                id: expect.any(String),
                name: "logo.svg",
                type: "image/svg+xml",
                size: Buffer.byteLength(SVG),
                folderId: "brand",
                url: expect.stringMatching(/^https:\/\/files\.example\.com\/.+\/logo\.svg$/)
            });

            const listed = await callTool("listFiles", { folderId: "brand", type: "image/" });
            expect(listed.data.files).toEqual([uploaded.data]);
            expect(listed.data.meta).toMatchObject({ hasMoreItems: false, totalCount: 1 });

            const other = await callTool("listFiles", { folderId: "other" });
            expect(other.data.files).toEqual([]);

            const read = await callTool("getFile", { id: uploaded.data.id });
            expect(read.data).toEqual(uploaded.data);
        });

        it("refuses contents over 256 KB without decoding them", async () => {
            const { callTool, storage } = useToolHandler();
            const decode = vi.spyOn(Buffer, "from");
            const tooLong = "A".repeat(InlineFileContents.MAX_BASE64_LENGTH + 4);

            const result = await callTool("uploadFileInline", {
                name: "big.txt",
                base64: tooLong
            });
            const decodedTooLong = decode.mock.calls.some(call => call[0] === tooLong);
            decode.mockRestore();

            expect(result.error).toContain("An inline file can be at most 262144 bytes");
            expect(decodedTooLong).toBe(false);
            expect(storage.objects.size).toBe(0);
        });

        it("accepts exactly 256 KB, and refuses contents that aren't base64", async () => {
            const { callTool } = useToolHandler();
            const largest = Buffer.alloc(InlineFileContents.MAX_BYTES, 1).toString("base64");

            const fits = await callTool("uploadFileInline", { name: "data.bin", base64: largest });
            const garbled = await callTool("uploadFileInline", {
                name: "data.txt",
                base64: "not base64!"
            });

            expect(fits.data).toMatchObject({ size: InlineFileContents.MAX_BYTES });
            expect(garbled.error).toBe("The file's contents are not valid base64.");
        });

        it("tells the agent how to find a file that doesn't exist", async () => {
            const { callTool } = useToolHandler();

            const result = await callTool("getFile", { id: "no-such-file" });

            expect(result.error).toBe(
                'There is no file with id "no-such-file". Call listFiles to find the file\'s id.'
            );
        });

        it("refuses a user without File Manager access", async () => {
            const { callTool } = useToolHandler({ permissions: [] });

            const listed = await callTool("listFiles", {});
            const uploaded = await callTool("uploadFileInline", {
                name: "a.txt",
                base64: toBase64("hello")
            });

            expect(listed.error).toContain("Not authorized");
            expect(uploaded.error).toContain("Not authorized");
        });
    });

    describe("createFileUpload and completeFileUpload", () => {
        const setup = (params: { identity?: typeof GRACE } = {}) => {
            const storage = createMemoryStorage();
            const payloads = createUploadPayloads();
            const handler = useToolHandler({
                storage,
                identity: params.identity,
                plugins: [payloads.register]
            });

            // What the agent's `curl` does: puts the bytes where the upload's key says.
            const sendBytes = (key: string, contents: string, contentType: string | null) => {
                storage.objects.set(storage.objectKey("root", key), {
                    contents: Buffer.from(contents),
                    contentType
                });
            };

            return { ...handler, payloads, sendBytes };
        };

        it("hands out an upload URL, then creates the file once the bytes are stored as declared", async () => {
            const { callTool, payloads, sendBytes, getFile } = setup();

            const started = await callTool("createFileUpload", {
                name: "hero.jpg",
                type: "image/jpeg",
                size: 9,
                folderId: "heroes"
            });

            expect(started.error).toBeUndefined();
            const [requested] = payloads.requested;
            expect(requested.expiresIn).toBe(PendingUpload.LIFETIME_MS / 1000);
            expect(started.data).toMatchObject({
                uploadId: expect.any(String),
                url: "https://uploads.example.com/",
                fields: { key: requested.file.key, "Content-Type": "image/jpeg" },
                fileField: "file",
                name: "hero.jpg",
                type: "image/jpeg",
                size: 9
            });
            expect(started.data.curl).toBe(
                `curl -sS -f -X POST 'https://uploads.example.com/' -F 'key=${requested.file.key}' -F 'Content-Type=image/jpeg' -F 'policy=it'"'"'s-signed' -F 'file=@<path-to-file>;type=image/jpeg'`
            );

            // Nothing sent yet: the agent is told to send it first, and can try again.
            const early = await callTool("completeFileUpload", {
                uploadId: started.data.uploadId
            });
            expect(early.error).toContain("Nothing has been uploaded");

            sendBytes(requested.file.key, "JPEG-DATA", "image/jpeg");
            const completed = await callTool("completeFileUpload", {
                uploadId: started.data.uploadId
            });

            expect(completed.error).toBeUndefined();
            expect(started.data.uploadId).not.toBe(requested.file.id);
            expect(completed.data).toMatchObject({
                id: requested.file.id,
                name: "hero.jpg",
                type: "image/jpeg",
                size: 9,
                folderId: "heroes"
            });
            const [response] = await getFile({ id: completed.data.id }, ["key"]);
            expect(response.data.fileManager.getFile.data).toMatchObject({
                key: requested.file.key
            });

            // Done once: the upload is gone.
            const again = await callTool("completeFileUpload", {
                uploadId: started.data.uploadId
            });
            expect(again.error).toContain("There is no open upload");
        });

        it("accepts the bytes when storage keeps no content type, as standalone's doesn't", async () => {
            const { callTool, payloads, sendBytes } = setup();
            const started = await callTool("createFileUpload", { name: "notes.txt", size: 5 });
            sendBytes(payloads.requested[0].file.key, "hello", null);

            const completed = await callTool("completeFileUpload", {
                uploadId: started.data.uploadId
            });

            expect(completed.data).toMatchObject({ name: "notes.txt", type: "text/plain" });
        });

        it("refuses bytes of another size or type, and deletes them with the upload", async () => {
            const { callTool, payloads, sendBytes, storage } = setup();

            const wrongSize = await callTool("createFileUpload", { name: "a.png", size: 3 });
            const sizeKey = payloads.requested[0].file.key;
            sendBytes(sizeKey, "too long", "image/png");
            const sizeResult = await callTool("completeFileUpload", {
                uploadId: wrongSize.data.uploadId
            });

            const wrongType = await callTool("createFileUpload", { name: "b.png", size: 3 });
            const typeKey = payloads.requested[1].file.key;
            sendBytes(typeKey, "exe", "application/x-msdownload");
            const typeResult = await callTool("completeFileUpload", {
                uploadId: wrongType.data.uploadId
            });

            expect(sizeResult.error).toContain("doesn't match what upload");
            expect(sizeResult.error).toContain("received 8 bytes");
            expect(typeResult.error).toContain("application/x-msdownload");
            expect(storage.objects.has(storage.objectKey("root", sizeKey))).toBe(false);
            expect(storage.objects.has(storage.objectKey("root", typeKey))).toBe(false);

            const retried = await callTool("completeFileUpload", {
                uploadId: wrongSize.data.uploadId
            });
            expect(retried.error).toContain("There is no open upload");
        });

        it("refuses a size outside File Manager's upload settings before handing out a URL", async () => {
            const { callTool, payloads, updateSettings } = setup();
            await updateSettings({ data: { uploadMaxFileSize: 100 } });

            const result = await callTool("createFileUpload", { name: "big.png", size: 101 });

            expect(result.error).toContain("outside allowed range");
            expect(payloads.requested).toHaveLength(0);
        });

        it("lets one user have 10 open uploads, and frees expired ones with their bytes", async () => {
            const { callTool, payloads, sendBytes, storage } = setup();
            const uploadIds: string[] = [];
            for (let index = 0; index < PendingUpload.OPEN_LIMIT; index++) {
                const started = await callTool("createFileUpload", {
                    name: `${index}.txt`,
                    size: 1
                });
                expect(started.error).toBeUndefined();
                uploadIds.push(started.data.uploadId);
            }
            const firstKey = payloads.requested[0].file.key;
            sendBytes(firstKey, "x", "text/plain");

            const eleventh = await callTool("createFileUpload", { name: "11.txt", size: 1 });
            expect(eleventh.error).toContain("You already have 10 open uploads");

            // An hour later every one has expired: the next upload deletes them and what they stored.
            const now = Date.now();
            const later = vi.spyOn(Date, "now").mockReturnValue(now + PendingUpload.LIFETIME_MS);
            const afterExpiry = await callTool("createFileUpload", { name: "12.txt", size: 1 });
            const expired = await callTool("completeFileUpload", { uploadId: uploadIds[1] });
            later.mockRestore();

            expect(afterExpiry.error).toBeUndefined();
            expect(storage.objects.has(storage.objectKey("root", firstKey))).toBe(false);
            expect(expired.error).toContain("There is no open upload");
        });

        it("keeps a completed file's bytes when its leftover upload expires", async () => {
            const storage = createMemoryStorage();
            const payloads = createUploadPayloads();
            // Storage refuses to delete the completed upload's record, so it is left behind.
            const failingDeletes = (container: Container) => {
                class FailingDeletePendingUploadRepository
                    implements DeletePendingUploadRepository.Interface
                {
                    async execute() {
                        return Result.fail(new FilePersistenceError(new Error("Storage is down.")));
                    }
                }
                container.register(
                    DeletePendingUploadRepository.createImplementation({
                        implementation: FailingDeletePendingUploadRepository,
                        dependencies: []
                    })
                );
            };
            const { callTool, getFile, updateSettings } = useToolHandler({
                storage,
                plugins: [payloads.register, failingDeletes]
            });

            const started = await callTool("createFileUpload", { name: "kept.txt", size: 4 });
            const key = payloads.requested[0].file.key;
            storage.objects.set(storage.objectKey("root", key), {
                contents: Buffer.from("kept"),
                contentType: "text/plain"
            });
            const completed = await callTool("completeFileUpload", {
                uploadId: started.data.uploadId
            });
            expect(completed.error).toBeUndefined();

            // A retry that fails before storing anything leaves the earlier attempt's mark alone.
            await updateSettings({ data: { uploadMaxFileSize: 1 } });
            const retried = await callTool("completeFileUpload", {
                uploadId: started.data.uploadId
            });
            expect(retried.error).toContain("outside allowed range");

            // After expiry, neither the next upload nor completing the leftover again deletes them.
            const now = Date.now();
            const later = vi.spyOn(Date, "now").mockReturnValue(now + PendingUpload.LIFETIME_MS);
            const next = await callTool("createFileUpload", { name: "next.txt", size: 1 });
            const again = await callTool("completeFileUpload", {
                uploadId: started.data.uploadId
            });
            later.mockRestore();

            expect(next.error).toBeUndefined();
            expect(again.error).toContain("There is no open upload");
            expect(storage.objects.has(storage.objectKey("root", key))).toBe(true);
            const [response] = await getFile({ id: completed.data.id }, ["key"]);
            expect(response.data.fileManager.getFile.data).toMatchObject({ key });
        });

        it("doesn't let another user complete someone's upload", async () => {
            const storage = createMemoryStorage();
            const payloads = createUploadPayloads();
            const ada = useToolHandler({ storage, plugins: [payloads.register] });
            const grace = useToolHandler({
                storage,
                identity: GRACE,
                plugins: [payloads.register]
            });

            const started = await ada.callTool("createFileUpload", { name: "a.txt", size: 1 });
            storage.objects.set(storage.objectKey("root", payloads.requested[0].file.key), {
                contents: Buffer.from("x"),
                contentType: "text/plain"
            });
            const byGrace = await grace.callTool("completeFileUpload", {
                uploadId: started.data.uploadId
            });
            const byAda = await ada.callTool("completeFileUpload", {
                uploadId: started.data.uploadId
            });

            expect(byGrace.error).toContain("There is no open upload");
            expect(byAda.error).toBeUndefined();
        });

        it("refuses a user who can't create files", async () => {
            const payloads = createUploadPayloads();
            const readOnly = useToolHandler({
                permissions: [{ name: "fm.file", rwd: "r" }],
                plugins: [payloads.register]
            });

            const result = await readOnly.callTool("createFileUpload", { name: "a.txt", size: 1 });

            expect(result.error).toContain("Not authorized");
            expect(payloads.requested).toHaveLength(0);
        });
    });
});
