export interface IAaclFeatureFlags {
    teams?: boolean;
    privateFiles?: boolean;
    folderLevelPermissions?: boolean;
    hcmsFieldPermissions?: boolean;
}

export interface IFileManagerFeatureFlags {
    threatDetection?: boolean;
}

export interface IAiPowerupsWebsiteBuilderFeatureFlags {
    pageGeneration?: boolean;
    pageTranslation?: boolean;
}

export interface IAiPowerupsFileManagerFeatureFlags {
    imageEnrichment?: boolean;
}

export interface IAiPowerupsCmsFeatureFlags {
    entryGeneration?: boolean;
    entryComparison?: boolean;
    entryTranslation?: boolean;
}

export interface IAiPowerupsFeatureFlags {
    websiteBuilder?: IAiPowerupsWebsiteBuilderFeatureFlags;
    fileManager?: IAiPowerupsFileManagerFeatureFlags;
    lexicalGeneration?: boolean;
    adminAssistant?: boolean;
    /**
     * The project's MCP endpoint (`<api>/mcp`), where outside agents call the same tools the Admin
     * assistant has. Sold on the WCP license (`aiPowerups.mcp`): on when the license allows it, and
     * `mcp: false` turns it off. While it's off, `/mcp` and its OAuth metadata answer 404.
     */
    mcp?: boolean;
    cms?: IAiPowerupsCmsFeatureFlags;
}

export interface ICollaborationFeatureFlags {
    comments?: boolean;
    activityLog?: boolean;
}

/**
 * Top-level feature flags interface. Add new flags here as needed.
 * A boolean value controls whether the feature is enabled.
 * An object value means the feature is enabled, but with specific sub-options.
 * Keep this file free of @webiny/* package imports.
 */
export interface IFeatureFlagsDto {
    multiTenancy?: boolean;
    languages?: boolean;
    advancedPublishingWorkflow?: boolean;
    advancedAccessControlLayer?: boolean | IAaclFeatureFlags;
    auditLogs?: boolean;
    recordLocking?: boolean;
    fileManager?: IFileManagerFeatureFlags;
    aiPowerups?: boolean | IAiPowerupsFeatureFlags;
    abTesting?: boolean;
    collaboration?: boolean | ICollaborationFeatureFlags;
    /**
     * On unless explicitly `false`. Read at project-config time, so `false` keeps the webhooks
     * extension (API + Admin) out of the build entirely.
     */
    webhooks?: boolean;
    /**
     * On unless explicitly `false`. Webiny as an OAuth authorization server, which apps such as MCP
     * clients sign in through. `false` keeps it out of the API build entirely.
     */
    oauth?: boolean;
    /**
     * On unless explicitly `false`. Read at project-config time, so setting it to `false` keeps the
     * navigation menus extension (API + Admin) out of the build entirely.
     */
    navigationMenus?: boolean;
    /**
     * Opt-in. Shows the Tenant Manager's storage picker and Storage column, for a deploy that
     * declares extra tenant storages (`Infra.TenantStorage.*`). Only the UI: a tenant whose
     * `settings.storage` names a storage keeps running there when it's off.
     */
    perTenantStorage?: boolean;
}
