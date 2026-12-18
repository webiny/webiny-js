import { afterEach, describe, expect, it, vi } from "vitest";
import type { Container } from "@webiny/di";
import { Container as DiContainer } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { FileUrlGenerator } from "@webiny/api-file-manager/features/file/FileUrlGenerator/abstractions.js";
import { FileNotFoundError } from "@webiny/api-file-manager/domain/file/errors.js";
import type { File } from "@webiny/api-file-manager/domain/file/types.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import { RequestFileUploadTool } from "~/api/features/fileUpload/tools/RequestFileUploadTool.js";
import { GetFileUploadRequestTool } from "~/api/features/fileUpload/tools/GetFileUploadRequestTool.js";
import { RequestFileUploadUseCase } from "~/api/features/fileUpload/abstractions.js";
import { createMcpTestHandler, TEST_ADMIN_URL, USER } from "./helpers/createMcpTestHandler.js";

const SOMEONE_ELSE = { id: "user-2", type: "admin", displayName: "John Roe" };

const REQUEST_FIELDS = /* GraphQL */ `
    data {
        id
        clientName
        tenant
        name
        folderId
        note
        status
        fileId
        expiresAt
    }
    error {
        code
        message
    }
`;

const GET_REQUEST = /* GraphQL */ `
    query Get($id: ID!) {
        mcp {
            getFileUploadRequest(id: $id) {
                ${REQUEST_FIELDS}
            }
        }
    }
`;

const COMPLETE_REQUEST = /* GraphQL */ `
    mutation Complete($id: ID!, $fileId: ID!) {
        mcp {
            completeFileUploadRequest(id: $id, fileId: $fileId) {
                ${REQUEST_FIELDS}
            }
        }
    }
`;

/*
 * File Manager, as far as the upload requests reach into it: the files a person uploaded, by tenant.
 * The page uploads through File Manager's own GraphQL, which these tests don't need.
 */
const createFiles = () => {
    const files = new Map<string, File>();

    const add = (tenant: string, id: string, name: string) => {
        files.set(`${tenant}/${id}`, {
            id,
            key: `${id}/${name}`,
            name,
            size: 4,
            type: "image/png",
            metadata: {},
            location: { folderId: "root" },
            tags: [],
            description: "",
            createdOn: "2026-12-08T10:00:00.000Z",
            modifiedOn: undefined,
            savedOn: "2026-12-08T10:00:00.000Z",
            createdBy: { id: USER.id, displayName: USER.displayName, type: "admin" },
            modifiedBy: undefined,
            savedBy: { id: USER.id, displayName: USER.displayName, type: "admin" }
        });
    };

    const register = (container: Container) => {
        class FakeGetFileUseCase implements GetFileUseCase.Interface {
            constructor(private tenantContext: TenantContext.Interface) {}

            async execute(id: string) {
                const file = files.get(`${this.tenantContext.getTenant().id}/${id}`);
                if (!file) {
                    return Result.fail(new FileNotFoundError(id));
                }
                return Result.ok(file);
            }
        }

        class FakeFileUrlGenerator implements FileUrlGenerator.Interface {
            async generateUrl(file: File) {
                return `https://files.example.com/${file.key}`;
            }
        }

        container.register(
            GetFileUseCase.createImplementation({
                implementation: FakeGetFileUseCase,
                dependencies: [TenantContext]
            })
        );
        container.register(
            FileUrlGenerator.createImplementation({
                implementation: FakeFileUrlGenerator,
                dependencies: []
            })
        );
    };

    return { add, register };
};

const setup = () => {
    const files = createFiles();
    const handler = createMcpTestHandler({ setup: files.register });
    // The token's user, and the person answering in Admin.
    handler.setPermissions(USER.id, [{ name: "*" }]);
    handler.setPermissions(SOMEONE_ELSE.id, [{ name: "*" }]);

    // The person answering in Admin, signed in there, in `tenant`.
    const asPerson = async (
        query: string,
        variables: Record<string, unknown>,
        options: { tenant?: string; identity?: typeof SOMEONE_ELSE } = {}
    ) => {
        handler.signIn(options.identity ?? USER);
        const body = await handler.graphql(query, variables, options.tenant ?? "root");
        handler.signIn(null);
        return body.data.mcp;
    };

    return { ...handler, files, asPerson };
};

describe("Asking the person to upload a file", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("offers requestFileUpload and getFileUploadRequest to MCP only", () => {
        const container = new DiContainer();
        container.register(RequestFileUploadTool);
        container.register(GetFileUploadRequestTool);

        const tools = container.resolveAll(AiSdkToolDefinition);

        expect(tools.map(tool => [tool.name, tool.availableIn])).toEqual([
            ["requestFileUpload", ["mcp"]],
            ["getFileUploadRequest", ["mcp"]]
        ]);
    });

    it("hands the agent an Admin link, and the file once the person uploads it there", async () => {
        const handler = setup();
        const { accessToken } = await handler.connect();

        const asked = await handler.callTool(accessToken, "requestFileUpload", {
            name: "the hero image",
            note: "The photo you attached, please.",
            folderId: "heroes"
        });
        expect(asked.result.isError).toBeUndefined();
        const { id, url, expiresAt } = asked.result.structuredContent;
        expect(url).toBe(`${TEST_ADMIN_URL}/mcp/upload/${id}`);
        const lifetime = new Date(expiresAt).getTime() - Date.now();
        expect(lifetime).toBeGreaterThan(FileUploadRequest.LIFETIME_MS - 60_000);
        expect(lifetime).toBeLessThanOrEqual(FileUploadRequest.LIFETIME_MS);

        const waiting = await handler.callTool(accessToken, "getFileUploadRequest", { id });
        expect(waiting.result.structuredContent).toMatchObject({
            id,
            status: "pending",
            file: null
        });

        // The page: the person sees who asks and for what.
        const opened = await handler.asPerson(GET_REQUEST, { id });
        expect(opened.getFileUploadRequest).toEqual({
            data: {
                id,
                clientName: "Test MCP Client",
                tenant: "root",
                name: "the hero image",
                folderId: "heroes",
                note: "The photo you attached, please.",
                status: "pending",
                fileId: null,
                expiresAt
            },
            error: null
        });

        handler.files.add("root", "file-1", "hero.png");
        const completed = await handler.asPerson(COMPLETE_REQUEST, { id, fileId: "file-1" });
        expect(completed.completeFileUploadRequest.data).toMatchObject({
            status: "uploaded",
            fileId: "file-1"
        });

        const done = await handler.callTool(accessToken, "getFileUploadRequest", { id });
        expect(done.result.structuredContent).toEqual({
            id,
            status: "uploaded",
            expiresAt,
            file: {
                id: "file-1",
                name: "hero.png",
                type: "image/png",
                size: 4,
                url: "https://files.example.com/file-1/hero.png",
                folderId: "root",
                tags: [],
                description: "",
                createdOn: "2026-12-08T10:00:00.000Z",
                savedOn: "2026-12-08T10:00:00.000Z"
            }
        });

        // Answered once.
        handler.files.add("root", "file-2", "other.png");
        const again = await handler.asPerson(COMPLETE_REQUEST, { id, fileId: "file-2" });
        expect(again.completeFileUploadRequest.error).toMatchObject({
            code: "Mcp/FileUploadRequest/Closed"
        });
    });

    it("shows a request only to the connection that made it and the person it was made of", async () => {
        const handler = setup();
        const first = await handler.connect();
        const second = await handler.connect();

        const asked = await handler.callTool(first.accessToken, "requestFileUpload", {});
        const { id } = asked.result.structuredContent;

        const byOtherConnection = await handler.callTool(
            second.accessToken,
            "getFileUploadRequest",
            {
                id
            }
        );
        expect(byOtherConnection.result.isError).toBe(true);
        expect(byOtherConnection.result.content[0].text).toContain("There is no upload request");

        const bySomeoneElse = await handler.asPerson(
            GET_REQUEST,
            { id },
            { identity: SOMEONE_ELSE }
        );
        expect(bySomeoneElse.getFileUploadRequest.error).toMatchObject({
            code: "Mcp/FileUploadRequest/NotFound"
        });

        handler.files.add("root", "file-1", "hero.png");
        const completedBySomeoneElse = await handler.asPerson(
            COMPLETE_REQUEST,
            { id, fileId: "file-1" },
            { identity: SOMEONE_ELSE }
        );
        expect(completedBySomeoneElse.completeFileUploadRequest.error).toMatchObject({
            code: "Mcp/FileUploadRequest/NotFound"
        });
    });

    it("refuses a file that doesn't exist in the request's tenant", async () => {
        const handler = setup();
        const { accessToken } = await handler.connect();
        const asked = await handler.callTool(accessToken, "requestFileUpload", {});
        const { id } = asked.result.structuredContent;

        const missing = await handler.asPerson(COMPLETE_REQUEST, { id, fileId: "no-such-file" });

        expect(missing.completeFileUploadRequest.error).toMatchObject({
            code: "Mcp/FileUploadRequest/InvalidFile"
        });
    });

    it("keeps the file in the tenant the request was made in", async () => {
        const handler = setup();
        await handler.createTenant("acme", "Acme");
        const { accessToken } = await handler.connect({ tenants: ["root", "acme"] });

        const asked = await handler.callTool(accessToken, "requestFileUpload", { tenant: "acme" });
        const { id } = asked.result.structuredContent;

        // The page opens in the request's tenant: it reads the request from anywhere...
        const opened = await handler.asPerson(GET_REQUEST, { id });
        expect(opened.getFileUploadRequest.data).toMatchObject({ tenant: "acme" });

        // ...but only takes a file in it.
        handler.files.add("root", "file-1", "hero.png");
        const inRoot = await handler.asPerson(COMPLETE_REQUEST, { id, fileId: "file-1" });
        expect(inRoot.completeFileUploadRequest.error).toMatchObject({
            code: "Mcp/FileUploadRequest/WrongTenant"
        });

        handler.files.add("acme", "file-2", "hero.png");
        const inAcme = await handler.asPerson(
            COMPLETE_REQUEST,
            { id, fileId: "file-2" },
            { tenant: "acme" }
        );
        expect(inAcme.completeFileUploadRequest.data).toMatchObject({ status: "uploaded" });

        const checkedInRoot = await handler.callTool(accessToken, "getFileUploadRequest", {
            id,
            tenant: "root"
        });
        expect(checkedInRoot.result.isError).toBe(true);
        expect(checkedInRoot.result.content[0].text).toContain('is for tenant "acme"');

        const checkedInAcme = await handler.callTool(accessToken, "getFileUploadRequest", {
            id,
            tenant: "acme"
        });
        expect(checkedInAcme.result.structuredContent.file).toMatchObject({ id: "file-2" });
    });

    it("expires after 30 minutes", async () => {
        const handler = setup();
        const { accessToken } = await handler.connect();
        const asked = await handler.callTool(accessToken, "requestFileUpload", {});
        const { id } = asked.result.structuredContent;

        const now = Date.now();
        vi.spyOn(Date, "now").mockReturnValue(now + FileUploadRequest.LIFETIME_MS);

        handler.files.add("root", "file-1", "hero.png");
        const completed = await handler.asPerson(COMPLETE_REQUEST, { id, fileId: "file-1" });
        expect(completed.completeFileUploadRequest.error).toMatchObject({
            code: "Mcp/FileUploadRequest/Closed",
            message: `Upload request "${id}" has expired. Ask the agent for a new link.`
        });

        const opened = await handler.asPerson(GET_REQUEST, { id });
        expect(opened.getFileUploadRequest.data).toMatchObject({ status: "expired" });
    });

    it("lets a person have 10 open requests at once", async () => {
        const handler = setup();
        const { accessToken } = await handler.connect();

        for (let index = 0; index < FileUploadRequest.OPEN_LIMIT; index++) {
            const asked = await handler.callTool(accessToken, "requestFileUpload", {});
            expect(asked.result.isError).toBeUndefined();
        }
        const eleventh = await handler.callTool(accessToken, "requestFileUpload", {});

        expect(eleventh.result.isError).toBe(true);
        expect(eleventh.result.content[0].text).toContain("already 10 open upload requests");
    });

    it("can't be asked for without an MCP connection", async () => {
        const handler = setup();
        const root = await handler.getRootContainer();

        const result = await root.resolve(RequestFileUploadUseCase).execute({});

        expect(result.isFail() && result.error.code).toBe("Mcp/FileUploadRequest/NotConnected");
    });
});
