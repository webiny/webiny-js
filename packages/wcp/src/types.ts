import type { WCP_FEATURE_LABEL } from "./index.js";
import type { ProjectStatus } from "./ProjectStatus.js";

export interface WcpProject {
    orgId: string;
    projectId: string;
    package: {
        features: ProjectPackageFeatures;
    };
}

export interface ILicense {
    // TODO: identify all places where raw license data is being used and refactor.
    getRawLicense: () => DecryptedWcpProjectLicense | null;
    getProject(): WcpProject | null;
    toDto(): DecryptedWcpProjectLicense | null;
    canUseFeature: (featureId: keyof typeof WCP_FEATURE_LABEL) => boolean;
    canUseAacl: () => boolean;
    canUseTeams: () => boolean;
    canUseAuditLogs: () => boolean;
    canUsePrivateFiles: () => boolean;
    canUseFileManagerThreatDetection: () => boolean;
    canUseFolderLevelPermissions: () => boolean;
    canUseRecordLocking: () => boolean;
    canUseWorkflows: () => boolean;
    canUseHcmsFieldPermissions: () => boolean;
    canUseAiImageEnrichment: () => boolean;
    canUseAiPageGeneration: () => boolean;
    canUseAiPageTranslation: () => boolean;
    canUseAiLexicalGeneration: () => boolean;
    canUseAiAdminAssistant: () => boolean;
    canUseAiMcp: () => boolean;
    canUseAiEntryGeneration: () => boolean;
    canUseAiEntryComparison: () => boolean;
    canUseAiEntryTranslation: () => boolean;
    canUseAbTesting: () => boolean;
    canUseAiPowerups: () => boolean;
    canUseCollaboration: () => boolean;
    canUseComments: () => boolean;
    canUseActivityLog: () => boolean;
    canUseLanguages: () => boolean;
    getProjectStatus(): ProjectStatus;
}

export declare type WcpProjectEnvironment = {
    id: string;
    apiKey: string;
    org: {
        id: string;
    };
    project: {
        id: string;
    };
};

export interface WcpEnvironmentResponseDto {
    id: string;
    status: string;
    name: string;
    apiKey: string;
    org: {
        id: string;
        name: string;
    };
    project: {
        id: string;
        name: string;
    };
    user: {
        id: string;
        email: string;
    } | null;
}

export declare type EncryptedWcpProjectLicense = string;

export enum PROJECT_PACKAGE_FEATURE_NAME {
    SEATS = "seats",
    MT = "multiTenancy",
    APW = "advancedPublishingWorkflow",
    AACL = "advancedAccessControlLayer",
    /**
     * @deprecated Use `AUDIT_LOGS` instead.
     * TODO: remove oxlint disable when removing AL enum value.
     */
    // oxlint-disable-next-line typescript/no-duplicate-enum-values
    AL = "auditLogs",
    AUDIT_LOGS = "auditLogs",
    RECORD_LOCKING = "recordLocking",
    FILE_MANAGER = "fileManager",
    AI_POWERUPS = "aiPowerups",
    AB_TESTING = "abTesting",
    COLLABORATION = "collaboration",
    STATUS = "status"
}

export enum MT_OPTIONS_MAX_COUNT_TYPE {
    SEAT_BASED = "seatBased",
    FIXED = "fixed"
}

export type ProjectStatusMessageType = "red" | "yellow" | "green";

export interface ProjectStatusMessage {
    type: ProjectStatusMessageType;
    text: string;
}

export interface ProjectPackageFeatures {
    [PROJECT_PACKAGE_FEATURE_NAME.SEATS]: {
        // This is always true because WCP projects immediately get access to seats (by default 1 seat).
        enabled: true;
        options: {
            maxCount: number;
        };
    };
    [PROJECT_PACKAGE_FEATURE_NAME.MT]: {
        // This is always true because WCP projects immediately get access to multi-tenancy.
        enabled: true;
        options: {
            maxCount: {
                type: MT_OPTIONS_MAX_COUNT_TYPE;
                count?: number;
            };
        };
    };
    [PROJECT_PACKAGE_FEATURE_NAME.APW]: {
        enabled: boolean;
    };
    [PROJECT_PACKAGE_FEATURE_NAME.AUDIT_LOGS]: {
        enabled: boolean;
    };
    [PROJECT_PACKAGE_FEATURE_NAME.RECORD_LOCKING]: {
        enabled: boolean;
    };
    [PROJECT_PACKAGE_FEATURE_NAME.AACL]: {
        enabled: boolean;
        options: {
            teams: boolean;
            privateFiles: boolean;
            folderLevelPermissions: boolean;
            hcmsFieldPermissions: boolean;
        };
    };
    [PROJECT_PACKAGE_FEATURE_NAME.FILE_MANAGER]: {
        enabled: boolean;
        options: { threatDetection: boolean };
    };
    [PROJECT_PACKAGE_FEATURE_NAME.AI_POWERUPS]: {
        enabled: boolean;
        options: {
            websiteBuilder?: { pageGeneration?: boolean; pageTranslation?: boolean };
            fileManager?: { imageEnrichment?: boolean };
            lexicalGeneration?: boolean;
            adminAssistant?: boolean;
            mcp?: boolean;
            cms?: {
                entryGeneration?: boolean;
                entryComparison?: boolean;
                entryTranslation?: boolean;
            };
        };
    };
    [PROJECT_PACKAGE_FEATURE_NAME.AB_TESTING]: {
        enabled: boolean;
    };
    [PROJECT_PACKAGE_FEATURE_NAME.COLLABORATION]: {
        enabled: boolean;
        options: {
            comments?: boolean;
            activityLog?: boolean;
        };
    };
    // Optional: licenses issued before WCP had it carry none. Read it through `getProjectStatus()`.
    [PROJECT_PACKAGE_FEATURE_NAME.STATUS]?: {
        // `false` shuts the project down.
        enabled: boolean;
        options: {
            message: ProjectStatusMessage | null;
            // Blocks admin logins while the API keeps serving content.
            loginBlocked?: boolean;
        };
    };
}

export interface DecryptedWcpProjectLicense {
    orgId: string;
    projectId: string;
    package: {
        features: ProjectPackageFeatures;
    };
}
