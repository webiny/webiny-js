import { afterEach, describe, expect, it, vi } from "vitest";
import { Webiny } from "~/index.js";

const FILE = {
    id: "abc",
    key: "uploads/0123456789abcdef/avatar/abc/me.png",
    name: "me.png",
    type: "image/png",
    size: 5
};

const createSdk = (response: unknown) => {
    const variables: Record<string, unknown>[] = [];
    const fetchFn = vi.fn(async (_url: string, options: RequestInit) => {
        const body = JSON.parse(String(options.body));
        variables.push(body.variables);
        const data = { fileManager: { getUserUploadPayload: response } };
        return new Response(JSON.stringify({ data }), {
            status: 200,
            headers: { "Content-Type": "application/json" }
        });
    });
    const sdk = new Webiny({
        endpoint: "https://api.example.com",
        token: "token-1",
        tenant: "root",
        fetch: fetchFn as unknown as typeof fetch
    });
    return { sdk, variables };
};

// The upload itself goes to storage with the global fetch, not the SDK's.
const stubStorage = (status = 204) => {
    const uploads: { url: string; form: FormData }[] = [];
    vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, options: RequestInit) => {
            uploads.push({ url, form: options.body as FormData });
            return new Response(null, { status });
        })
    );
    return uploads;
};

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("fileManager.uploadUserFile", () => {
    it("asks for a payload for the purpose, then sends the file to storage", async () => {
        const { sdk, variables } = createSdk({
            data: {
                data: { url: "https://storage.example.com", fields: { key: FILE.key } },
                file: FILE
            },
            error: null
        });
        const uploads = stubStorage();

        const result = await sdk.fileManager.uploadUserFile({
            purpose: "avatar",
            file: Buffer.from("image"),
            name: "me.png",
            type: "image/png"
        });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(FILE);
        expect(variables[0]).toEqual({
            data: { purpose: "avatar", name: "me.png", type: "image/png", size: 5 }
        });
        expect(uploads).toHaveLength(1);
        expect(uploads[0].url).toBe("https://storage.example.com");
        expect(uploads[0].form.get("key")).toBe(FILE.key);
    });

    it("returns the API's error and uploads nothing", async () => {
        const { sdk } = createSdk({
            data: null,
            error: { code: "FileManager/UserUpload/ValidationError", message: "Too big." }
        });
        const uploads = stubStorage();

        const result = await sdk.fileManager.uploadUserFile({
            purpose: "avatar",
            file: Buffer.from("image"),
            name: "me.png",
            type: "image/png"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("API_ERROR");
        expect(result.error.data).toEqual({ code: "FileManager/UserUpload/ValidationError" });
        expect(uploads).toEqual([]);
    });

    it("fails when storage refuses the file", async () => {
        const { sdk } = createSdk({
            data: { data: { url: "https://storage.example.com", fields: {} }, file: FILE },
            error: null
        });
        stubStorage(403);

        const result = await sdk.fileManager.uploadUserFile({
            purpose: "avatar",
            file: Buffer.from("image"),
            name: "me.png",
            type: "image/png"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("NETWORK_ERROR");
    });
});
