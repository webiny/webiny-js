import type { ProjectPackageFeatures } from "./types.js";
import type { ProjectStatusMessage } from "./types.js";
import type { ProjectStatusMessageType } from "./types.js";

export type ProjectStatusState = "active" | "loginBlocked" | "shutDown";

export interface ProjectStatusDto {
    state: ProjectStatusState;
    message: ProjectStatusMessage | null;
}

type StatusFeature = ProjectPackageFeatures["status"];

const MESSAGE_TYPES: string[] = ["red", "yellow", "green"];

/*
 * `enabled: false` shuts the project down, `options.loginBlocked` blocks admin logins, anything else
 * (no `status` feature, no license) is active. The message is independent of the state.
 */
export class ProjectStatus {
    static readonly SHUT_DOWN_CODE = "Wcp/ProjectStatus/ShutDown";
    static readonly LOGIN_BLOCKED_CODE = "Wcp/ProjectStatus/LoginBlocked";

    private constructor(private readonly dto: ProjectStatusDto) {}

    static fromFeature(feature: StatusFeature | undefined): ProjectStatus {
        const state = ProjectStatus.toState(feature);
        const message = ProjectStatus.toMessage(feature?.options?.message);
        return new ProjectStatus({ state, message });
    }

    // `null` when the value isn't a status DTO, for example the body of an unrelated error.
    static fromDto(value: unknown): ProjectStatus | null {
        const record = ProjectStatus.toRecord(value);
        if (!record) {
            return null;
        }
        const { state } = record;
        if (state !== "active" && state !== "loginBlocked" && state !== "shutDown") {
            return null;
        }
        const message = ProjectStatus.toMessage(record.message);
        return new ProjectStatus({ state, message });
    }

    // The status the API refused a request with, read from its error body; `null` for any other error.
    static fromError(error: unknown): ProjectStatus | null {
        const record = ProjectStatus.toRecord(error);
        if (!record) {
            return null;
        }
        const state = ProjectStatus.toRefusalState(record.code);
        if (!state) {
            return null;
        }
        const data = ProjectStatus.toRecord(record.data);
        const message = ProjectStatus.toMessage(data?.message);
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
        const record = ProjectStatus.toRecord(value);
        if (!record) {
            return null;
        }
        const { type, text } = record;
        if (!ProjectStatus.isMessageType(type)) {
            return null;
        }
        if (typeof text !== "string" || text.trim() === "") {
            return null;
        }
        return { type, text };
    }

    private static isMessageType(value: unknown): value is ProjectStatusMessageType {
        return typeof value === "string" && MESSAGE_TYPES.includes(value);
    }

    private static toRecord(value: unknown): Record<string, unknown> | null {
        if (typeof value !== "object" || value === null) {
            return null;
        }
        const record: Record<string, unknown> = { ...value };
        return record;
    }
}
