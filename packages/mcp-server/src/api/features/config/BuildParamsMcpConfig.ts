import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { MCP_BUILD_PARAM } from "~/api/domain/constants.js";
import { McpConfig as McpConfigValue } from "~/api/domain/McpConfig.js";
import type { McpConfigInput } from "~/api/domain/McpConfig.js";
import { McpConfig } from "./abstractions.js";

/**
 * The configuration from the project's `<Api.BuildParam paramName="Mcp" value={{ ... }} />`, e.g.
 * `{ hiddenTools: ["createRole", "updateUserAccess"] }`.
 */
class BuildParamsMcpConfigImpl implements McpConfig.Interface {
    private readonly config: McpConfigValue;

    constructor(buildParams: BuildParams.Interface) {
        this.config = McpConfigValue.create(buildParams.get<McpConfigInput>(MCP_BUILD_PARAM));
    }

    hides(toolName: string): boolean {
        return this.config.hides(toolName);
    }
}

export const BuildParamsMcpConfig = McpConfig.createImplementation({
    implementation: BuildParamsMcpConfigImpl,
    dependencies: [BuildParams]
});
