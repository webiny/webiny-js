import type { IFeatureFlagsDto } from "./types.js";

export type KnownFeatureFlag =
    | "multiTenancy"
    | "languages"
    | "advancedPublishingWorkflow"
    | "advancedAccessControlLayer"
    | "advancedAccessControlLayer.teams"
    | "advancedAccessControlLayer.privateFiles"
    | "advancedAccessControlLayer.folderLevelPermissions"
    | "advancedAccessControlLayer.hcmsFieldPermissions"
    | "auditLogs"
    | "recordLocking"
    | "fileManager.threatDetection"
    | "aiPowerups"
    | "aiPowerups.websiteBuilder.pageGeneration"
    | "aiPowerups.websiteBuilder.pageTranslation"
    | "aiPowerups.fileManager.imageEnrichment"
    | "aiPowerups.lexicalGeneration"
    | "aiPowerups.adminAssistant"
    | "aiPowerups.mcp"
    | "aiPowerups.cms.entryGeneration"
    | "aiPowerups.cms.entryComparison"
    | "aiPowerups.cms.entryTranslation"
    | "abTesting"
    | "collaboration"
    | "collaboration.comments"
    | "collaboration.activityLog"
    | "webhooks"
    | "oauth"
    | "perTenantStorage";

export type FeatureFlagName = KnownFeatureFlag | (string & {});

/**
 * Flags a `true` parent doesn't switch on: each is on only when it is itself set to `true`.
 * `aiPowerups: true` turns on the AI Power-Ups, not the MCP endpoint that opens their tools to
 * outside agents.
 */
const OPT_IN_FLAGS: ReadonlySet<FeatureFlagName> = new Set<FeatureFlagName>(["aiPowerups.mcp"]);

export class FeatureFlags {
    static fromDto(dto: IFeatureFlagsDto): FeatureFlags {
        return new FeatureFlags(dto);
    }

    constructor(private readonly flags: IFeatureFlagsDto = {}) {}

    isExplicitlyDisabled(name: FeatureFlagName): boolean {
        const segments = name.split(".");
        let current: unknown = this.flags;

        for (let i = 0; i < segments.length; i++) {
            if (current === false) {
                return true;
            }
            if (current === undefined || current === true) {
                return false;
            }
            if (typeof current === "object" && current !== null) {
                current = (current as Record<string, unknown>)[segments[i]];
                continue;
            }
            return false;
        }

        return current === false;
    }

    isEnabled(name: FeatureFlagName): boolean {
        if (OPT_IN_FLAGS.has(name)) {
            return this.isSetToTrue(name);
        }

        const segments = name.split(".");
        let current: unknown = this.flags;

        for (let i = 0; i < segments.length; i++) {
            if (current === false || current === undefined) {
                return false;
            }
            if (current === true) {
                return true;
            }
            if (typeof current === "object" && current !== null) {
                current = (current as Record<string, unknown>)[segments[i]];
                continue;
            }
            return false;
        }

        // After walking all segments: object = enabled (group with sub-options),
        // true = enabled, false/undefined = disabled.
        if (typeof current === "object" && current !== null) {
            return true;
        }
        return current === true;
    }

    private isSetToTrue(name: FeatureFlagName): boolean {
        let current: unknown = this.flags;

        for (const segment of name.split(".")) {
            if (typeof current !== "object" || current === null) {
                return false;
            }
            current = (current as Record<string, unknown>)[segment];
        }

        return current === true;
    }

    toDto() {
        return {
            multiTenancy: this.isEnabled("multiTenancy"),
            languages: this.isEnabled("languages"),
            advancedPublishingWorkflow: this.isEnabled("advancedPublishingWorkflow"),
            advancedAccessControlLayer: this.isEnabled("advancedAccessControlLayer")
                ? {
                      teams: this.isEnabled("advancedAccessControlLayer.teams"),
                      privateFiles: this.isEnabled("advancedAccessControlLayer.privateFiles"),
                      folderLevelPermissions: this.isEnabled(
                          "advancedAccessControlLayer.folderLevelPermissions"
                      ),
                      hcmsFieldPermissions: this.isEnabled(
                          "advancedAccessControlLayer.hcmsFieldPermissions"
                      )
                  }
                : false,
            auditLogs: this.isEnabled("auditLogs"),
            recordLocking: this.isEnabled("recordLocking"),
            fileManager: {
                threatDetection: this.isEnabled("fileManager.threatDetection")
            },
            aiPowerups: this.isEnabled("aiPowerups")
                ? {
                      websiteBuilder: {
                          pageGeneration: this.isEnabled(
                              "aiPowerups.websiteBuilder.pageGeneration"
                          ),
                          pageTranslation: this.isEnabled(
                              "aiPowerups.websiteBuilder.pageTranslation"
                          )
                      },
                      fileManager: {
                          imageEnrichment: this.isEnabled("aiPowerups.fileManager.imageEnrichment")
                      },
                      lexicalGeneration: this.isEnabled("aiPowerups.lexicalGeneration"),
                      adminAssistant: this.isEnabled("aiPowerups.adminAssistant"),
                      mcp: this.isEnabled("aiPowerups.mcp"),
                      cms: {
                          entryGeneration: this.isEnabled("aiPowerups.cms.entryGeneration"),
                          entryComparison: this.isEnabled("aiPowerups.cms.entryComparison"),
                          entryTranslation: this.isEnabled("aiPowerups.cms.entryTranslation")
                      }
                  }
                : false,
            abTesting: this.isEnabled("abTesting"),
            collaboration: this.isEnabled("collaboration")
                ? {
                      comments: this.isEnabled("collaboration.comments"),
                      activityLog: this.isEnabled("collaboration.activityLog")
                  }
                : false,
            // Opt-out, not opt-in: `isEnabled` would turn an unset flag into `false` here, and the
            // license decorators rebuild from `toDto()`.
            webhooks: !this.isExplicitlyDisabled("webhooks"),
            oauth: !this.isExplicitlyDisabled("oauth"),
            perTenantStorage: this.isEnabled("perTenantStorage")
        };
    }
}
