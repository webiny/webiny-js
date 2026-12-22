import type { ILicense, ProjectPackageFeatures, ProjectStatusMessage } from "./types.js";

export type ProjectStatusState = "active" | "loginBlocked" | "shutDown";

export interface ProjectStatusDto {
    state: ProjectStatusState;
    message: ProjectStatusMessage | null;
}

type StatusFeature = ProjectPackageFeatures["status"];

const MESSAGE_TYPES: string[] = ["red", "yellow", "green"];

/**
 * The state WCP puts the whole project in, read from the license's `status` feature:
 *
 * - `shutDown`: `enabled` is `false`. The API answers every request with a 503.
 * - `loginBlocked`: `options.loginBlocked` is `true`. Admin users get a 403; API keys and anonymous
 *   requests keep working, so the website stays up.
 * - `active`: anything else, including a license with no `status` feature or no license at all.
 *
 * The message is independent of the state: WCP can show one in any of the three.
 */
export class ProjectStatus {
    static readonly SHUT_DOWN_CODE = "Wcp/ProjectStatus/ShutDown";
    static readonly LOGIN_BLOCKED_CODE = "Wcp/ProjectStatus/LoginBlocked";

    private constructor(private readonly dto: ProjectStatusDto) {}

    static fromLicense(license: ILicense): ProjectStatus {
        return ProjectStatus.fromFeature(license.getRawLicense()?.package?.features?.status);
    }

    static fromFeature(feature: StatusFeature | undefined): ProjectStatus {
        return new ProjectStatus({
            state: ProjectStatus.toState(feature),
            message: ProjectStatus.toMessage(feature?.options?.message)
        });
    }

    /** `null` when the value isn't a status DTO, for example the body of an unrelated error. */
    static fromDto(value: unknown): ProjectStatus | null {
        if (typeof value !== "object" || value === null) {
            return null;
        }
        const { state, message } = value as Record<string, unknown>;
        if (state !== "active" && state !== "loginBlocked" && state !== "shutDown") {
            return null;
        }
        return new ProjectStatus({ state, message: ProjectStatus.toMessage(message) });
    }

    // The status the API refused a request with, read from its error body; `null` for any other error.
    static fromError(error: unknown): ProjectStatus | null {
        if (typeof error !== "object" || error === null) {
            return null;
        }
        const { code, data } = error as Record<string, unknown>;
        const state = ProjectStatus.toRefusalState(code);
        if (!state) {
            return null;
        }
        let message: ProjectStatusMessage | null = null;
        if (typeof data === "object" && data !== null) {
            message = ProjectStatus.toMessage((data as Record<string, unknown>).message);
        }
        return new ProjectStatus({ state, message });
    }

    get state(): ProjectStatusState {
        return this.dto.state;
    }

    get message(): ProjectStatusMessage | null {
        return this.dto.message;
    }

    isShutDown(): boolean {
        return this.dto.state === "shutDown";
    }

    isLoginBlocked(): boolean {
        return this.dto.state === "loginBlocked";
    }

    toDto(): ProjectStatusDto {
        return { state: this.dto.state, message: this.dto.message };
    }

    private static toState(feature: StatusFeature | undefined): ProjectStatusState {
        if (!feature) {
            return "active";
        }
        if (feature.enabled === false) {
            return "shutDown";
        }
        if (feature.options?.loginBlocked === true) {
            return "loginBlocked";
        }
        return "active";
    }

    private static toRefusalState(code: unknown): ProjectStatusState | null {
        if (code === ProjectStatus.SHUT_DOWN_CODE) {
            return "shutDown";
        }
        if (code === ProjectStatus.LOGIN_BLOCKED_CODE) {
            return "loginBlocked";
        }
        return null;
    }

    private static toMessage(value: unknown): ProjectStatusMessage | null {
        if (typeof value !== "object" || value === null) {
            return null;
        }
        const { type, text } = value as Record<string, unknown>;
        if (typeof type !== "string" || !MESSAGE_TYPES.includes(type)) {
            return null;
        }
        if (typeof text !== "string" || text.trim() === "") {
            return null;
        }
        return { type: type as ProjectStatusMessage["type"], text };
    }
}
