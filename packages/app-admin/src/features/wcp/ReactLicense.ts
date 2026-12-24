import type { DecryptedWcpProjectLicense, ILicense, WcpProject } from "@webiny/wcp/types.js";
import type { WCP_FEATURE_LABEL } from "@webiny/wcp";
import type { ProjectStatus } from "@webiny/wcp";

export class ReactLicense implements ILicense {
    private readonly license: ILicense;

    constructor(license: ILicense) {
        this.license = license;
    }

    getProject(): WcpProject | null {
        return this.license.getProject();
    }

    canUseAacl(): boolean {
        return this.license.canUseAacl();
    }

    canUseAuditLogs(): boolean {
        return this.license.canUseAuditLogs();
    }

    canUseFeature(featureId: keyof typeof WCP_FEATURE_LABEL): boolean {
        return this.license.canUseFeature(featureId);
    }

    canUseFileManagerThreatDetection(): boolean {
        return this.license.canUseFileManagerThreatDetection();
    }

    canUseFolderLevelPermissions(): boolean {
        return this.license.canUseFolderLevelPermissions();
    }

    canUseHcmsFieldPermissions(): boolean {
        return this.license.canUseHcmsFieldPermissions();
    }

    canUsePrivateFiles(): boolean {
        return this.license.canUsePrivateFiles();
    }

    canUseRecordLocking(): boolean {
        return this.license.canUseRecordLocking();
    }

    canUseTeams(): boolean {
        return this.license.canUseTeams();
    }

    getRawLicense(): DecryptedWcpProjectLicense | null {
        return this.license.getRawLicense();
    }

    public canUseWorkflows(): boolean {
        return this.license.canUseWorkflows();
    }

    canUseAiImageEnrichment(): boolean {
        return this.license.canUseAiImageEnrichment();
    }

    canUseAiPageGeneration(): boolean {
        return this.license.canUseAiPageGeneration();
    }

    canUseAiPageTranslation(): boolean {
        return this.license.canUseAiPageTranslation();
    }

    canUseAiLexicalGeneration(): boolean {
        return this.license.canUseAiLexicalGeneration();
    }

    canUseAiAdminAssistant(): boolean {
        return this.license.canUseAiAdminAssistant();
    }

    canUseAiMcp(): boolean {
        return this.license.canUseAiMcp();
    }

    canUseAiEntryGeneration(): boolean {
        return this.license.canUseAiEntryGeneration();
    }

    canUseAiEntryComparison(): boolean {
        return this.license.canUseAiEntryComparison();
    }

    canUseAiEntryTranslation(): boolean {
        return this.license.canUseAiEntryTranslation();
    }

    canUseAiPowerups(): boolean {
        return this.license.canUseAiPowerups();
    }

    canUseAbTesting(): boolean {
        return this.license.canUseAbTesting();
    }

    canUseCollaboration(): boolean {
        return this.license.canUseCollaboration();
    }

    canUseComments(): boolean {
        return this.license.canUseComments();
    }

    canUseActivityLog(): boolean {
        return this.license.canUseActivityLog();
    }

    canUseLanguages(): boolean {
        return this.license.canUseLanguages();
    }

    getProjectStatus(): ProjectStatus {
        return this.license.getProjectStatus();
    }

    toDto(): DecryptedWcpProjectLicense | null {
        return this.license.toDto();
    }
}
