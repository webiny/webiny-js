import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { TenantContext } from "@webiny/app-admin/features/tenancy/abstractions.js";
import type { FileUploadRequestDto } from "~/admin/domain/types.js";
import { FileUploadRequestGateway } from "~/admin/features/fileUploadRequests/abstractions.js";
import { FileUploadRequestsFeature } from "~/admin/features/fileUploadRequests/feature.js";
import { FileUploadGateway } from "~/admin/features/fileUpload/abstractions.js";
import { FileUploadFeature } from "~/admin/features/fileUpload/feature.js";
import { UploadPagePresenterFeature } from "~/admin/presentation/upload/feature.js";

const REQUEST: FileUploadRequestDto = {
    id: "req-1",
    clientName: "Claude",
    tenant: "root",
    name: "the hero image",
    folderId: "heroes",
    note: "The photo you attached, please.",
    status: "pending",
    fileId: null,
    expiresAt: "2026-12-08T10:30:00.000Z"
};

/*
 * The page with the API and File Manager's upload faked: what the API says about each request,
 * the tenant Admin is in, and every upload and answer the page sent.
 */
const setup = () => {
    const api = {
        requests: { "req-1": { ...REQUEST } } as Record<string, FileUploadRequestDto>,
        completeError: null as GatewayError | null,
        completed: [] as { id: string; fileId: string }[]
    };
    const fileManager = {
        uploadError: null as GatewayError | null,
        uploads: [] as { name: string; folderId: string | null }[]
    };
    const admin = {
        tenant: "root" as string | null,
        switches: [] as { tenantId: string | null; redirectTo: string | undefined }[]
    };

    const container = new Container();
    FileUploadRequestsFeature.register(container);
    FileUploadFeature.register(container);
    UploadPagePresenterFeature.register(container);

    container.registerInstance(FileUploadRequestGateway, {
        get: async id => {
            const request = api.requests[id];
            if (!request) {
                throw new GatewayError({
                    code: "Mcp/FileUploadRequest/NotFound",
                    message: `There is no upload request "${id}".`
                });
            }
            return request;
        },
        complete: async (id, fileId) => {
            if (api.completeError) {
                throw api.completeError;
            }
            api.completed.push({ id, fileId });
            return { ...api.requests[id], status: "uploaded", fileId };
        }
    });
    container.registerInstance(FileUploadGateway, {
        upload: async params => {
            if (fileManager.uploadError) {
                throw fileManager.uploadError;
            }
            params.onProgress?.({ sent: 2, total: 4, percentage: 50 });
            fileManager.uploads.push({ name: params.file.name, folderId: params.folderId });
            return { id: "file-1", name: params.file.name };
        }
    });
    container.registerInstance(TenantContext, {
        getCurrentTenant: () => admin.tenant,
        setTenant: (tenantId, options) => {
            admin.switches.push({ tenantId, redirectTo: options?.redirectTo });
        },
        onTenantChange: () => () => undefined
    });

    const { presenter } = UploadPagePresenterFeature.resolve(container);
    return { api, fileManager, admin, presenter };
};

const heroImage = () => new File(["PNG!"], "hero.png", { type: "image/png" });

describe("Upload page", () => {
    it("shows who asks and for what, ready for the file", async () => {
        const { presenter } = setup();

        await presenter.init("req-1");

        expect(presenter.vm).toEqual({
            status: "ready",
            description: "Claude asked you to upload: the hero image.",
            note: "The photo you attached, please.",
            clientName: "Claude",
            error: null,
            fileName: null,
            progress: 0,
            doneMessage: null
        });
    });

    it("uploads the file to the folder asked for, answers the request, and says it is done", async () => {
        const { api, fileManager, presenter } = setup();
        await presenter.init("req-1");

        await presenter.upload(heroImage());

        expect(fileManager.uploads).toEqual([{ name: "hero.png", folderId: "heroes" }]);
        expect(api.completed).toEqual([{ id: "req-1", fileId: "file-1" }]);
        expect(presenter.vm).toMatchObject({
            status: "uploaded",
            fileName: "hero.png",
            progress: 100,
            doneMessage:
                '"hero.png" is uploaded. Go back to Claude: it can use the file now. You can close this page.'
        });
    });

    it("lets the person try again when the upload fails", async () => {
        const { api, fileManager, presenter } = setup();
        await presenter.init("req-1");
        fileManager.uploadError = new GatewayError({ message: "Network error." });

        await presenter.upload(heroImage());

        expect(presenter.vm).toMatchObject({
            status: "ready",
            error: "Could not upload the file: Network error."
        });
        expect(api.completed).toEqual([]);

        fileManager.uploadError = null;
        await presenter.upload(heroImage());
        expect(presenter.vm.status).toBe("uploaded");
    });

    it("stops when the request closed while the file was uploading", async () => {
        const { api, presenter } = setup();
        await presenter.init("req-1");
        api.completeError = new GatewayError({
            code: "Mcp/FileUploadRequest/Closed",
            message: 'Upload request "req-1" has expired. Ask the agent for a new link.'
        });

        await presenter.upload(heroImage());

        expect(presenter.vm).toMatchObject({
            status: "error",
            error: 'Upload request "req-1" has expired. Ask the agent for a new link.'
        });
    });

    it("opens the request's tenant first, coming back to this page", async () => {
        const { api, admin, presenter } = setup();
        api.requests["req-1"].tenant = "acme";

        await presenter.init("req-1");

        expect(presenter.vm.status).toBe("switchingTenant");
        expect(admin.switches).toEqual([{ tenantId: "acme", redirectTo: "/mcp/upload/req-1" }]);
    });

    it("says an expired link has expired, and takes no file", async () => {
        const { api, fileManager, presenter } = setup();
        api.requests["req-1"].status = "expired";

        await presenter.init("req-1");
        await presenter.upload(heroImage());

        expect(presenter.vm).toMatchObject({
            status: "error",
            error: "This upload link has expired. Ask Claude for a new one."
        });
        expect(fileManager.uploads).toEqual([]);
    });

    it("says a request that already has its file is done", async () => {
        const { api, presenter } = setup();
        api.requests["req-1"].status = "uploaded";

        await presenter.init("req-1");

        expect(presenter.vm).toMatchObject({
            status: "uploaded",
            doneMessage:
                "The file is uploaded. Go back to Claude: it can use the file now. You can close this page."
        });
    });

    it("explains a link that isn't the person's, or has no request in it", async () => {
        const { presenter } = setup();

        await presenter.init("someone-elses");
        expect(presenter.vm).toMatchObject({
            status: "error",
            error: 'There is no upload request "someone-elses".'
        });

        await presenter.init(undefined);
        expect(presenter.vm.error).toBe(
            "This link has no upload request in it. Ask the app for a new link."
        );
    });
});
