import { BaseError } from "@webiny/feature/api";

type InstallSystemErrorData = {
    reason: string;
};

export class InstallSystemError extends BaseError<InstallSystemErrorData> {
    override readonly code = "Core/System/InstallFailed" as const;

    constructor(data: InstallSystemErrorData) {
        super({
            message: `System installation failed: ${data.reason}`,
            data
        });
    }
}

type SystemAlreadyInstalledErrorData = {
    message?: string;
};

export class SystemAlreadyInstalledError extends BaseError<SystemAlreadyInstalledErrorData> {
    override readonly code = "Core/System/AlreadyInstalled" as const;

    constructor(data: SystemAlreadyInstalledErrorData = {}) {
        super({
            message: "System is already installed!",
            data
        });
    }
}
