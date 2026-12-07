import { makeAutoObservable } from "mobx";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/app-admin/features/tenancy/abstractions.js";
import type { AuthorizationRequest } from "~/admin/domain/AuthorizationRequest.js";
import { ConsentLink } from "~/admin/domain/ConsentLink.js";
import { ApproveAuthorizationRequestUseCase } from "~/admin/features/authorizationRequests/abstractions.js";
import { DenyAuthorizationRequestUseCase } from "~/admin/features/authorizationRequests/abstractions.js";
import { GetAuthorizationRequestUseCase } from "~/admin/features/authorizationRequests/abstractions.js";
import type { IConsentViewModel } from "~/admin/presentation/consent/abstractions.js";
import { AUTHORIZATION_REQUEST_NOT_FOUND } from "~/shared/errors.js";
import { AuthorizePresenter as Abstraction } from "./abstractions.js";
import type { AuthorizeStatus } from "./abstractions.js";

type AnswerUseCase = ApproveAuthorizationRequestUseCase.Interface;

class AuthorizePresenterImpl implements Abstraction.Interface {
    private status: AuthorizeStatus = "loading";
    private request: AuthorizationRequest | null = null;
    private error: string | null = null;
    private answering = false;
    private leavingMessage: string | null = null;
    // Each `init` gets a number, so a load that finishes after a newer one started is ignored.
    private loadNumber = 0;

    constructor(
        private getRequest: GetAuthorizationRequestUseCase.Interface,
        private approveRequest: ApproveAuthorizationRequestUseCase.Interface,
        private denyRequest: DenyAuthorizationRequestUseCase.Interface,
        private identityContext: IdentityContext.Interface,
        private tenantContext: TenantContext.Interface
    ) {
        makeAutoObservable<AuthorizePresenterImpl, "loadNumber">(this, { loadNumber: false });
    }

    get vm(): Abstraction.ViewModel {
        return {
            status: this.status,
            consent: this.getConsent(),
            error: this.error,
            leavingMessage: this.leavingMessage
        };
    }

    async init(requestId: string | undefined): Promise<void> {
        this.loadNumber++;
        const load = this.loadNumber;
        this.reset();

        if (!requestId) {
            this.showError(
                "This link has no sign-in request in it. Start the sign-in again from the app that sent you here."
            );
            return;
        }

        const result = await this.getRequest.execute(requestId);
        if (load !== this.loadNumber) {
            return;
        }
        if (result.isFail()) {
            this.showError(result.error.message);
            return;
        }
        this.showConsent(result.value);
    }

    async allow(): Promise<void> {
        await this.answer(this.approveRequest, "allowed");
    }

    async deny(): Promise<void> {
        await this.answer(this.denyRequest, "denied");
    }

    switchTenant(tenantId: string): void {
        const request = this.request;
        if (!request || this.answering) {
            return;
        }
        if (tenantId === request.access.tenant.id || !request.access.offersTenant(tenantId)) {
            return;
        }

        // Admin reloads in the new tenant, on this same request.
        const link = ConsentLink.forAuthorizationRequest(request.id);
        this.tenantContext.setTenant(tenantId, { redirectTo: link.toString() });
    }

    dispose(): void {
        this.loadNumber++;
        this.reset();
    }

    private async answer(useCase: AnswerUseCase, answer: "allowed" | "denied"): Promise<void> {
        const request = this.request;
        if (!request || this.answering || this.status !== "consent") {
            return;
        }

        this.startAnswering();
        const result = await useCase.execute(request.id);

        if (result.isFail()) {
            if (result.error.is(AUTHORIZATION_REQUEST_NOT_FOUND)) {
                this.showError(result.error.message);
                return;
            }
            this.answerFailed(result.error.message);
            return;
        }

        const { clientName } = request.access;
        this.leave(`You ${answer} ${clientName}. Returning you to it...`);
    }

    private getConsent(): IConsentViewModel | null {
        const request = this.request;
        if (!request || this.status !== "consent") {
            return null;
        }

        const { access } = request;
        const tenantOptions = access.tenantChoices().map(tenant => {
            return { label: tenant.name, value: tenant.id };
        });

        return {
            clientName: access.clientName,
            clientLogoUri: request.client.logoUri,
            clientNote: request.client.describe(),
            statement: access.describe(),
            details: request.describeReturn(),
            signedInAs: this.identityContext.getIdentity().displayName,
            tenantId: access.tenant.id,
            tenantOptions,
            canSwitchTenant: access.canSwitchTenant(),
            answering: this.answering
        };
    }

    private reset(): void {
        this.status = "loading";
        this.request = null;
        this.error = null;
        this.answering = false;
        this.leavingMessage = null;
    }

    private showConsent(request: AuthorizationRequest): void {
        this.request = request;
        this.status = "consent";
    }

    private showError(message: string): void {
        this.status = "error";
        this.request = null;
        this.answering = false;
        this.error = message;
    }

    private startAnswering(): void {
        this.answering = true;
        this.error = null;
    }

    private answerFailed(message: string): void {
        this.answering = false;
        this.error = message;
    }

    private leave(message: string): void {
        this.status = "leaving";
        this.answering = false;
        this.leavingMessage = message;
    }
}

export const AuthorizePresenter = Abstraction.createImplementation({
    implementation: AuthorizePresenterImpl,
    dependencies: [
        GetAuthorizationRequestUseCase,
        ApproveAuthorizationRequestUseCase,
        DenyAuthorizationRequestUseCase,
        IdentityContext,
        TenantContext
    ]
});
