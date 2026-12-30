import type { WCP_FEATURE_LABEL } from "./index.js";
import type { ILicense, WcpProject } from "./types.js";
import { ProjectStatus } from "./ProjectStatus.js";

export class NullLicense implements ILicense {
    getRawLicense() {
        return null;
    }

    toDto(): null {
        return null;
    }

    getProject(): WcpProject | null {
        return null;
    }

    canUseAacl() {
        return false;
    }

    canUseAuditLogs() {
        return false;
    }

    canUseFeature(featureId: keyof typeof WCP_FEATURE_LABEL): boolean {
        // For backwards compatibility, we need to check the legacy ENV variable `WEBINY_MULTI_TENANCY`.
        if (featureId === "multiTenancy") {
            return process.env.WEBINY_MULTI_TENANCY === "true";
        }

        return false;
    }

    canUseFileManagerThreatDetection() {
        return false;
    }

    canUseFolderLevelPermissions() {
        return false;
    }

    canUseHcmsFieldPermissions() {
        return false;
    }

    canUsePrivateFiles() {
        return false;
    }

    canUseRecordLocking() {
        return false;
    }

    canUseTeams() {
        return false;
    }

    public canUseWorkflows(): boolean {
        return false;
    }

    canUseAiImageEnrichment(): boolean {
        return false;
    }

    canUseAiPageGeneration(): boolean {
        return false;
    }

    canUseAiPageTranslation(): boolean {
        return false;
    }

    canUseAiLexicalGeneration(): boolean {
        return false;
    }

    canUseAiAdminAssistant(): boolean {
        return false;
    }

    canUseAiMcp(): boolean {
        return false;
    }

    canUseAiEntryGeneration(): boolean {
        return false;
    }

    canUseAiEntryComparison(): boolean {
        return false;
    }

    canUseAiEntryTranslation(): boolean {
        return false;
    }

    canUseAiPowerups(): boolean {
        return false;
    }

    canUseAbTesting(): boolean {
        return false;
    }

    canUseCollaboration(): boolean {
        return false;
    }

    canUseComments(): boolean {
        return false;
    }

    canUseActivityLog(): boolean {
        return false;
    }

    // Same mapping as `License.canUseLanguages()`, so the legacy `WEBINY_MULTI_TENANCY` switch
    // still grants languages to a project without a WCP license.
    canUseLanguages(): boolean {
        return this.canUseFeature("multiTenancy");
    }

    getProjectStatus(): ProjectStatus {
        return ProjectStatus.fromFeature(undefined);
    }
}
