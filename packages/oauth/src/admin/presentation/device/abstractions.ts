import { createAbstraction } from "@webiny/feature/admin";
import type { IConsentPresenter } from "~/admin/presentation/consent/abstractions.js";
import type { IConsentPresenterViewModel } from "~/admin/presentation/consent/abstractions.js";
import type { IConsentViewModel } from "~/admin/presentation/consent/abstractions.js";

export type DeviceStatus = "enterCode" | "loading" | "consent" | "approved" | "denied";

export interface IDeviceViewModel extends IConsentPresenterViewModel {
    status: DeviceStatus;
    // The code field's value.
    userCode: string;
    canSubmitCode: boolean;
    // Set while `status` is "consent".
    consent: IConsentViewModel | null;
    // Why the code wasn't found, or why Allow or Deny failed.
    error: string | null;
    // Set while `status` is "approved" or "denied".
    doneMessage: string | null;
}

export interface IDevicePresenter extends IConsentPresenter {
    readonly vm: IDeviceViewModel;
    // With the code from the link the device printed, looks it up right away.
    init(userCode: string | undefined): Promise<void>;
    setUserCode(userCode: string): void;
    submitCode(): Promise<void>;
    // Back to the code field, for another device.
    startOver(): void;
    dispose(): void;
}

export const DevicePresenter = createAbstraction<IDevicePresenter>("OAuth/DevicePresenter");

export namespace DevicePresenter {
    export type Interface = IDevicePresenter;
    export type ViewModel = IDeviceViewModel;
}
