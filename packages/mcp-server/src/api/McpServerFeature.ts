import { createFeature } from "@webiny/feature/api";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { BuildParamsMcpConfig } from "~/api/features/config/BuildParamsMcpConfig.js";
import { McpOAuthResource } from "~/api/features/resource/McpOAuthResource.js";
import { IssuerMcpResourceLocator } from "~/api/features/resource/IssuerMcpResourceLocator.js";
import { RegistryMcpToolCatalog } from "~/api/features/catalog/RegistryMcpToolCatalog.js";
import { SdkMcpProtocolServer } from "~/api/features/protocol/SdkMcpProtocolServer.js";
import { TenantMcpCallScope } from "~/api/features/callScope/TenantMcpCallScope.js";
import { ServeMcpRequestUseCase } from "~/api/features/endpoint/ServeMcpRequestUseCase.js";
import { GetProtectedResourceMetadataUseCase } from "~/api/features/protectedResource/GetProtectedResourceMetadataUseCase.js";
import { GetCurrentSessionTool } from "~/api/features/session/GetCurrentSessionTool.js";
import { McpRouteDefinition } from "~/api/routes/McpRoute.js";
import { McpGetRouteDefinition } from "~/api/routes/McpMethodNotAllowedRoute.js";
import { McpDeleteRouteDefinition } from "~/api/routes/McpMethodNotAllowedRoute.js";
import { ProtectedResourceMetadataRouteDefinition } from "~/api/routes/ProtectedResourceMetadataRoute.js";
import { FileUploadRequestsFeature } from "~/api/features/fileUploadRequests/feature.js";
import { FileUploadHandoffFeature } from "~/api/features/fileUpload/feature.js";
import { RequestFileUploadTool } from "~/api/features/fileUpload/tools/RequestFileUploadTool.js";
import { GetFileUploadRequestTool } from "~/api/features/fileUpload/tools/GetFileUploadRequestTool.js";
import { McpSchema } from "~/api/graphql/McpSchema.js";

/**
 * The project's MCP endpoint, `<api>/mcp`, registered in every tenant scope next to the OAuth
 * server it signs its users in with.
 *
 * Gated here, at register time, on `aiPowerups.mcp`, the way AI Power-Ups gates itself. The licence
 * doesn't cover it yet, so it is the project's own flag: on only with `aiPowerups: { mcp: true }`
 * (`aiPowerups: true` alone doesn't turn it on, see `OPT_IN_FLAGS` in `@webiny/feature-flags`).
 * When it is off nothing is registered: `/mcp` and its metadata answer 404, and the OAuth server
 * refuses tokens for `<api>/mcp`.
 */
export const McpServerFeature = createFeature({
    name: "McpServer",
    register(container) {
        if (!container.resolve(FeatureFlags).get().isEnabled("aiPowerups.mcp")) {
            return;
        }

        container.register(BuildParamsMcpConfig).inSingletonScope();

        // The resource tokens are issued for, and its URL for a request.
        container.register(McpOAuthResource);
        container.register(IssuerMcpResourceLocator);

        /*
         * The tools: every registered `AiSdkToolDefinition` available in MCP. Not a singleton, so
         * it sees the tools every extension registers in the scope.
         */
        container.register(RegistryMcpToolCatalog);
        container.register(GetCurrentSessionTool);

        // Handing the person an Admin link to upload a file, and the page's GraphQL.
        FileUploadRequestsFeature.register(container);
        FileUploadHandoffFeature.register(container);
        container.register(RequestFileUploadTool);
        container.register(GetFileUploadRequestTool);
        container.register(McpSchema);

        // Each call in the tenant it names, as the connection's user there.
        container.register(TenantMcpCallScope);
        container.register(SdkMcpProtocolServer);
        container.register(ServeMcpRequestUseCase);
        container.register(GetProtectedResourceMetadataUseCase);

        container.register(McpRouteDefinition);
        container.register(McpGetRouteDefinition);
        container.register(McpDeleteRouteDefinition);
        container.register(ProtectedResourceMetadataRouteDefinition);
    }
});
