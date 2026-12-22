import { getWcpProjectEnvironment } from "./getWcpProjectEnvironment.js";
import type { DecryptedWcpProjectLicense, ILicense, WcpProject } from "./types.js";
import { getWcpProjectLicense } from "./licenses.js";
import { NullLicense } from "./NullLicense.js";
import { ProjectStatus } from "./ProjectStatus.js";
import type { WCP_FEATURE_LABEL } from "./index.js";

export class License implements ILicense {
    private readonly license: DecryptedWcpProjectLicense;

    static fromLicenseDto(license: DecryptedWcpProjectLicense | null) {
        if (!license) {
            return new NullLicense();
        }

        return new License(license);
    }

    static async fromEnvironment() {
        const wcpProjectEnvironment = getWcpProjectEnvironment();

        if (!wcpProjectEnvironment) {
            return new NullLicense();
        }

        const license = await getWcpProjectLicense({
            orgId: wcpProjectEnvironment.org.id,
            projectId: wcpProjectEnvironment.project.id,
            projectEnvironmentApiKey: wcpProjectEnvironment.apiKey
        });

        return License.fromLicenseDto(license);
    }

    private constructor(license: DecryptedWcpProjectLicense) {
        this.license = license;
    }

    getRawLicense(): DecryptedWcpProjectLicense {
        return this.license;
    }

    toDto(): DecryptedWcpProjectLicense {
        return this.license;
    }

    getProject(): WcpProject | null {
        return {
            orgId: this.license.orgId,
            projectId: this.license.projectId,
            package: this.license.package
        };
    }

    canUseFeature(wcpFeatureId: keyof typeof WCP_FEATURE_LABEL) {
        return this.license.package?.features?.[wcpFeatureId]?.enabled === true;
    }

    canUseAacl() {
        return this.canUseFeature("advancedAccessControlLayer");
    }

    canUseTeams() {
        if (!this.canUseAacl()) {
            return false;
        }

        return this.license.package.features.advancedAccessControlLayer.options.teams;
    }

    canUseFolderLevelPermissions() {
        if (!this.canUseAacl()) {
            return false;
        }

        return this.license.package.features.advancedAccessControlLayer.options
            .folderLevelPermissions;
    }

    canUseHcmsFieldPermissions() {
        if (!this.canUseAacl()) {
            return false;
        }

        return this.license.package.features.advancedAccessControlLayer.options
            .hcmsFieldPermissions;
    }

    canUsePrivateFiles() {
        if (!this.canUseAacl()) {
            return false;
        }

        return this.license.package.features.advancedAccessControlLayer.options.privateFiles;
    }

    canUseAuditLogs() {
        return this.canUseFeature("auditLogs");
    }

    canUseRecordLocking() {
        return this.canUseFeature("recordLocking");
    }

    canUseFileManagerThreatDetection() {
        return this.license.package.features.fileManager?.options.threatDetection ?? false;
    }

    public canUseWorkflows(): boolean {
        return this.canUseFeature("advancedPublishingWorkflow");
    }

    canUseAiImageEnrichment(): boolean {
        return (
            this.license.package.features.aiPowerups?.options?.fileManager?.imageEnrichment === true
        );
    }

    canUseAiPageGeneration(): boolean {
        return (
            this.license.package.features.aiPowerups?.options?.websiteBuilder?.pageGeneration ===
            true
        );
    }

    canUseAiPageTranslation(): boolean {
        return (
            this.license.package.features.aiPowerups?.options?.websiteBuilder?.pageTranslation ===
            true
        );
    }

    canUseAiLexicalGeneration(): boolean {
        return this.license.package.features.aiPowerups?.options?.lexicalGeneration === true;
    }

    canUseAiAdminAssistant(): boolean {
        return this.license.package.features.aiPowerups?.options?.adminAssistant === true;
    }

    canUseAiMcp(): boolean {
        return this.license.package.features.aiPowerups?.options?.mcp === true;
    }

    canUseAiEntryGeneration(): boolean {
        return this.license.package.features.aiPowerups?.options?.cms?.entryGeneration === true;
    }

    canUseAiEntryComparison(): boolean {
        return this.license.package.features.aiPowerups?.options?.cms?.entryComparison === true;
    }

    canUseAiEntryTranslation(): boolean {
        return this.license.package.features.aiPowerups?.options?.cms?.entryTranslation === true;
    }

    /*
     * Derived, not read off `aiPowerups.enabled`. The individual capabilities above already ignore
     * that parent, and WCP has projects carrying capabilities under a parent that reads false, so
     * anything else would switch off capabilities customers are currently using.
     */
    canUseAiPowerups(): boolean {
        return (
            this.canUseAiImageEnrichment() ||
            this.canUseAiPageGeneration() ||
            this.canUseAiPageTranslation() ||
            this.canUseAiLexicalGeneration() ||
            this.canUseAiAdminAssistant() ||
            this.canUseAiMcp() ||
            this.canUseAiEntryGeneration() ||
            this.canUseAiEntryComparison() ||
            this.canUseAiEntryTranslation()
        );
    }

    canUseAbTesting(): boolean {
        return this.canUseFeature("abTesting");
    }

    canUseCollaboration(): boolean {
        return this.canUseFeature("collaboration");
    }

    canUseComments(): boolean {
        if (!this.canUseCollaboration()) {
            return false;
        }

        return this.license.package.features.collaboration.options?.comments === true;
    }

    canUseActivityLog(): boolean {
        if (!this.canUseCollaboration()) {
            return false;
        }

        return this.license.package.features.collaboration.options?.activityLog === true;
    }

    /*
     * Languages are granted with multi-tenancy. This is the one place that mapping lives; everything
     * else asks for `languages`, so a change to which license option grants them only touches this.
     */
    canUseLanguages(): boolean {
        return this.canUseFeature("multiTenancy");
    }

    getProjectStatus(): ProjectStatus {
        const feature = this.license.package?.features?.status;
        return ProjectStatus.fromFeature(feature);
    }
}
