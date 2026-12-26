import { makeAutoObservable } from "mobx";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/index.js";
import type { DeviceAuthorization } from "~/admin/domain/DeviceAuthorization.js";
import type { TenantSelection } from "~/admin/domain/TenantSelection.js";
import { ApproveDeviceAuthorizationUseCase } from "~/admin/features/deviceAuthorizations/abstractions.js";
import { DenyDeviceAuthorizationUseCase } from "~/admin/features/deviceAuthorizations/abstractions.js";
import { GetDeviceAuthorizationUseCase } from "~/admin/features/deviceAuthorizations/abstractions.js";
import type { IConsentViewModel } from "~/admin/presentation/consent/abstractions.js";
import { DEVICE_AUTHORIZATION_NOT_FOUND } from "~/shared/errors.js";
import { DevicePresenter as Abstraction } from "./abstractions.js";
import type { DeviceStatus } from "./abstractions.js";

class DevicePresenterImpl implements Abstraction.Interface {
    private status: DeviceStatus = "enterCode";
    private userCode = "";
    private authorization: DeviceAuthorization | null = null;
    private selection: TenantSelection | null = null;
    private error: string | null = null;
    private answering = false;
    private doneMessage: string | null = null;
    // Each lookup gets a number, so one that finishes after a newer one started is ignored.
    private lookupNumber = 0;

    constructor(
        private getAuthorization: GetDeviceAuthorizationUseCase.Interface,
        private approveAuthorization: ApproveDeviceAuthorizationUseCase.Interface,
        private denyAuthorization: DenyDeviceAuthorizationUseCase.Interface,
        private identityContext: IdentityContext.Interface
    ) {
        makeAutoObservable<DevicePresenterImpl, "lookupNumber">(this, { lookupNumber: false });
    }

    get vm(): Abstraction.ViewModel {
        return {
            status: this.status,
            userCode: this.userCode,
            canSubmitCode: this.status === "enterCode" && this.userCode.trim().length > 0,
            consent: this.getConsent(),
            error: this.error,
            doneMessage: this.doneMessage
        };
    }

    async init(userCode: string | undefined): Promise<void> {
        this.reset();
        this.userCode = userCode?.trim() ?? "";
        if (this.userCode) {
            await this.submitCode();
        }
    }

    setUserCode(userCode: string): void {
        this.userCode = userCode;
        this.error = null;
    }

    async submitCode(): Promise<void> {
        const userCode = this.userCode.trim();
        if (this.status !== "enterCode" || !userCode) {
            return;
        }

        this.lookupNumber++;
        const lookup = this.lookupNumber;
        this.startLookup();

        const result = await this.getAuthorization.execute(userCode);
        if (lookup !== this.lookupNumber) {
            return;
        }
        if (result.isFail()) {
            this.lookupFailed(result.error.message);
            return;
        }
        this.showConsent(result.value);
    }

    async allow(): Promise<void> {
        const authorization = this.authorization;
        const selection = this.selection;
        if (!authorization || !selection || selection.isEmpty()) {
            return;
        }
        const tenants = selection.ids();
        const answered = await this.answer(userCode => {
            return this.approveAuthorization.execute(userCode, tenants);
        });
        if (!answered) {
            return;
        }
        const { clientName } = authorization.access;
        this.finish(
            "approved",
            `${clientName} is connected to ${selection.describeNames()}. Go back to your device: it finishes logging in on its own.`
        );
    }

    async deny(): Promise<void> {
        const authorization = this.authorization;
        const answered = await this.answer(userCode => this.denyAuthorization.execute(userCode));
        if (!answered || !authorization) {
            return;
        }
        this.finish(
            "denied",
            `You denied ${authorization.access.clientName}. The device stops waiting for this login.`
        );
    }

    selectTenants(tenantIds: string[]): void {
        if (!this.selection || this.answering) {
            return;
        }
        this.selection = this.selection.with(tenantIds);
    }

    startOver(): void {
        this.lookupNumber++;
        this.reset();
    }

    dispose(): void {
        this.lookupNumber++;
        this.reset();
    }

    // Whether the API took the answer. When it didn't, the error is on screen.
    private async answer(
        send: (userCode: string) => ApproveDeviceAuthorizationUseCase.Return
    ): Promise<boolean> {
        const authorization = this.authorization;
        if (!authorization || this.answering || this.status !== "consent") {
            return false;
        }

        this.startAnswering();
        const result = await send(authorization.userCode);
        if (result.isFail()) {
            if (result.error.is(DEVICE_AUTHORIZATION_NOT_FOUND)) {
                this.lookupFailed(result.error.message);
                return false;
            }
            this.answerFailed(result.error.message);
            return false;
        }
        return true;
    }

    private getConsent(): IConsentViewModel | null {
        const authorization = this.authorization;
        const selection = this.selection;
        if (!authorization || !selection || this.status !== "consent") {
            return null;
        }

        const { access } = authorization;
        const tenantOptions = access.tenantChoices().map(tenant => {
            return { label: tenant.name, value: tenant.id };
        });

        return {
            clientName: access.clientName,
            clientLogoUri: authorization.client.logoUri,
            clientNote: authorization.client.describe(),
            statement: access.describe(selection),
            details: authorization.describeCode(),
            signedInAs: this.identityContext.getIdentity().displayName,
            tenantIds: selection.ids(),
            tenantOptions,
            answering: this.answering,
            canAllow: !this.answering && !selection.isEmpty()
        };
    }

    private reset(): void {
        this.status = "enterCode";
        this.userCode = "";
        this.authorization = null;
        this.selection = null;
        this.error = null;
        this.answering = false;
        this.doneMessage = null;
    }

    private startLookup(): void {
        this.status = "loading";
        this.error = null;
    }

    // Back to the code field, with the code still in it, so a typo can be fixed.
    private lookupFailed(message: string): void {
        this.status = "enterCode";
        this.authorization = null;
        this.selection = null;
        this.answering = false;
        this.error = message;
    }

    private showConsent(authorization: DeviceAuthorization): void {
        this.authorization = authorization;
        this.selection = authorization.access.initialSelection();
        this.userCode = authorization.userCode;
        this.status = "consent";
    }

    private startAnswering(): void {
        this.answering = true;
        this.error = null;
    }

    private answerFailed(message: string): void {
        this.answering = false;
        this.error = message;
    }

    private finish(status: "approved" | "denied", message: string): void {
        this.status = status;
        this.answering = false;
        this.doneMessage = message;
    }
}

export const DevicePresenter = Abstraction.createImplementation({
    implementation: DevicePresenterImpl,
    dependencies: [
        GetDeviceAuthorizationUseCase,
        ApproveDeviceAuthorizationUseCase,
        DenyDeviceAuthorizationUseCase,
        IdentityContext
    ]
});
