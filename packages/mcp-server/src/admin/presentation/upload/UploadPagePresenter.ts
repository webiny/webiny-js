import { makeAutoObservable, runInAction } from "mobx";
import { TenantContext } from "@webiny/app-admin/features/tenancy/abstractions.js";
import type { FileUploadRequest } from "~/admin/domain/FileUploadRequest.js";
import type { UploadProgressDto } from "~/admin/domain/types.js";
import { CompleteFileUploadRequestUseCase } from "~/admin/features/fileUploadRequests/abstractions.js";
import { GetFileUploadRequestUseCase } from "~/admin/features/fileUploadRequests/abstractions.js";
import { UploadFileUseCase } from "~/admin/features/fileUpload/abstractions.js";
import { UploadPagePath } from "~/shared/UploadPagePath.js";
import { FILE_UPLOAD_REQUEST_CLOSED } from "~/shared/errors.js";
import { UploadPagePresenter as Abstraction } from "./abstractions.js";

class UploadPagePresenterImpl implements Abstraction.Interface {
    private status: Abstraction.Status = "loading";
    private request: FileUploadRequest | null = null;
    private error: string | null = null;
    private fileName: string | null = null;
    private progress = 0;
    // Each `init` gets a number, so a load that finishes after a newer one started is ignored.
    private loadNumber = 0;

    constructor(
        private getRequest: GetFileUploadRequestUseCase.Interface,
        private completeRequest: CompleteFileUploadRequestUseCase.Interface,
        private uploadFile: UploadFileUseCase.Interface,
        private tenantContext: TenantContext.Interface
    ) {
        makeAutoObservable<UploadPagePresenterImpl, "loadNumber">(this, { loadNumber: false });
    }

    get vm(): Abstraction.ViewModel {
        const request = this.request;
        return {
            status: this.status,
            description: request ? request.describe() : null,
            note: request ? request.note : null,
            clientName: request ? request.clientName : null,
            error: this.error,
            fileName: this.fileName,
            progress: this.progress,
            doneMessage: this.describeDone()
        };
    }

    async init(requestId: string | undefined): Promise<void> {
        this.loadNumber++;
        const load = this.loadNumber;
        this.reset();

        if (!requestId) {
            this.fail("This link has no upload request in it. Ask the app for a new link.");
            return;
        }

        const result = await this.getRequest.execute(requestId);
        if (load !== this.loadNumber) {
            return;
        }
        if (result.isFail()) {
            this.fail(result.error.message);
            return;
        }

        const request = result.value;
        runInAction(() => {
            this.request = request;
        });
        if (request.isUploaded()) {
            this.finish(null);
            return;
        }
        if (!request.isOpen()) {
            this.fail(`This upload link has expired. Ask ${request.clientName} for a new one.`);
            return;
        }

        const current = this.tenantContext.getCurrentTenant();
        if (!request.isInTenant(current)) {
            // The file goes to the tenant the agent works in; Admin reloads there, on this page.
            runInAction(() => {
                this.status = "switchingTenant";
            });
            const redirectTo = UploadPagePath.forRequest(request.id).toString();
            this.tenantContext.setTenant(request.tenant, { redirectTo });
            return;
        }

        runInAction(() => {
            this.status = "ready";
        });
    }

    async upload(file: File): Promise<void> {
        const request = this.request;
        if (!request || this.status !== "ready") {
            return;
        }

        this.startUpload(file.name);
        const uploaded = await this.uploadFile.execute({
            file,
            folderId: request.folderId,
            onProgress: progress => this.reportProgress(progress)
        });
        if (uploaded.isFail()) {
            this.uploadFailed(`Could not upload the file: ${uploaded.error.message}`);
            return;
        }

        const completed = await this.completeRequest.execute(request.id, uploaded.value.id);
        if (completed.isFail()) {
            if (completed.error.is(FILE_UPLOAD_REQUEST_CLOSED)) {
                this.fail(completed.error.message);
                return;
            }
            this.uploadFailed(completed.error.message);
            return;
        }
        this.finish(uploaded.value.name);
    }

    dispose(): void {
        this.loadNumber++;
        this.reset();
    }

    private describeDone(): string | null {
        if (this.status !== "uploaded") {
            return null;
        }
        let uploaded = "The file is uploaded.";
        if (this.fileName) {
            uploaded = `"${this.fileName}" is uploaded.`;
        }
        const clientName = this.request?.clientName ?? "the app";
        return `${uploaded} Go back to ${clientName}: it can use the file now. You can close this page.`;
    }

    private reset(): void {
        this.status = "loading";
        this.request = null;
        this.error = null;
        this.fileName = null;
        this.progress = 0;
    }

    private fail(message: string): void {
        this.status = "error";
        this.error = message;
    }

    private startUpload(fileName: string): void {
        this.status = "uploading";
        this.error = null;
        this.fileName = fileName;
        this.progress = 0;
    }

    private reportProgress(progress: UploadProgressDto): void {
        this.progress = progress.percentage;
    }

    // Back to the drop zone, with the reason, so the person can try again.
    private uploadFailed(message: string): void {
        this.status = "ready";
        this.error = message;
        this.progress = 0;
    }

    private finish(fileName: string | null): void {
        this.status = "uploaded";
        this.fileName = fileName;
        this.progress = 100;
    }
}

export const UploadPagePresenter = Abstraction.createImplementation({
    implementation: UploadPagePresenterImpl,
    dependencies: [
        GetFileUploadRequestUseCase,
        CompleteFileUploadRequestUseCase,
        UploadFileUseCase,
        TenantContext
    ]
});
