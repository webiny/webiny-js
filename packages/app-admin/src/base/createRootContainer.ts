import { createBrowserHistory } from "history";
import { Container } from "@webiny/di";
import { DefaultRouteElementRegistry } from "@webiny/app/presentation/router/RouteElementRegistry.js";
import { RouterGateway } from "@webiny/app/features/router/abstractions.js";
import { RouterFeature } from "@webiny/app/features/router/feature.js";
import { HistoryRouterGateway } from "@webiny/app/features/router/HistoryRouterGateway.js";
import { EnvConfigFeature } from "@webiny/app/features/envConfig/feature.js";
import { RuntimeConfigFeature } from "@webiny/app/features/runtimeConfig/feature.js";
import type { RuntimeConfig } from "@webiny/app/features/runtimeConfig/index.js";
import { GraphQLClientFeature } from "@webiny/app/features/graphqlClient/feature.js";
import { MainGraphQLClientFeature } from "@webiny/app/features/mainGraphQLClient/feature.js";
import { ApiRequestHeadersFeature } from "@webiny/app/features/apiRequestHeaders/feature.js";
import { ApiStreamClientFeature } from "@webiny/app/features/apiStreamClient/feature.js";
import { LocalStorageFeature } from "@webiny/app/features/localStorage/feature.js";
import { EventPublisherFeature } from "@webiny/app/features/eventPublisher/feature.js";
import { RecordChangesFeature } from "@webiny/app/features/recordChanges/feature.js";
import { NotificationsFeature } from "~/features/notifications/feature.js";
import { BannersFeature } from "~/features/banners/feature.js";
import { FeatureFlagsFeature } from "~/features/featureFlags/feature.js";
import { TenancyFeature } from "~/features/tenancy/feature.js";
import { ThemeFeature } from "~/features/theme/feature.js";
import { SystemInstallerFeature } from "~/presentation/installation/presenters/SystemInstaller/feature.js";
import { TelemetryFeature } from "~/features/telemetry/feature.js";
import { ErrorOverlayNetworkErrorHandler } from "~/errors/ErrorOverlayNetworkErrorHandler.js";
import { ToolsFeature } from "~/features/tools/feature.js";
import { TextToLexicalToolFeature } from "~/presentation/textToLexicalTool/feature.js";
import { ConfirmationFeature } from "~/features/confirmation/feature.js";
import { ClipboardFeature } from "~/features/clipboard/feature.js";
import { WcpFeature } from "~/features/wcp/feature.js";
import { ProjectStatusFeature } from "~/features/wcp/projectStatus/feature.js";
import { resolveApiUrl, resolveGraphqlUrl, resolveWebsocketUrl } from "./resolveApiUrl.js";

/**
 * Builds the admin's root container from the values in `config.json`, which the admin loaded
 * before calling this. Everything that needs them injects `RuntimeConfig` or `EnvConfig`.
 */
export function createRootContainer(config: RuntimeConfig.Interface) {
    const container = new Container();

    RuntimeConfigFeature.register(container, config);

    const trashBinRetention = config.get("WEBINY_ADMIN_TRASH_BIN_RETENTION_PERIOD_DAYS");
    // Kept as the string "undefined" when unset: it has always been the local storage prefix.
    const deploymentId = config.get("WEBINY_ADMIN_DEPLOYMENT_ID") ?? "undefined";

    EnvConfigFeature.register(container, {
        deploymentId,
        apiUrl: resolveApiUrl(config),
        debug: config.get("WEBINY_ADMIN_DEBUG") === "true",
        graphqlApiUrl: resolveGraphqlUrl(config),
        telemetryEnabled: config.get("REACT_APP_WEBINY_TELEMETRY") === "true",
        telemetryUserId: config.get("REACT_APP_WEBINY_TELEMETRY_USER_ID"),
        trashBinRetentionPeriodDays: trashBinRetention ? parseInt(trashBinRetention) : 60,
        wcpProjectId:
            config.get("REACT_APP_WEBINY_PROJECT_ID") || config.get("REACT_APP_WCP_PROJECT_ID"),
        websocketUrl: resolveWebsocketUrl(config)
    });

    // Router
    const history = createBrowserHistory();
    container.registerInstance(RouterGateway, new HistoryRouterGateway(history, ""));
    container.register(DefaultRouteElementRegistry).inSingletonScope();

    RouterFeature.register(container);

    EventPublisherFeature.register(container);
    RecordChangesFeature.register(container);

    NotificationsFeature.register(container);

    BannersFeature.register(container);

    GraphQLClientFeature.register(container, { batching: true, retry: true });

    MainGraphQLClientFeature.register(container);

    // Registered before TenancyFeature / AuthenticationContextFeature, which decorate it to add the
    // tenant and auth headers.
    ApiStreamClientFeature.register(container);

    // Extensions' extra API request headers. Before TenancyFeature, so the tenant and auth headers
    // wrap it and win over a provider's header of the same name.
    ApiRequestHeadersFeature.register(container);

    LocalStorageFeature.register(container, { prefix: `webiny/${deploymentId}` });

    ThemeFeature.register(container);

    TenancyFeature.register(container);

    WcpFeature.register(container);

    // Before the first request: its decorators catch the API refusing one because of WCP.
    ProjectStatusFeature.register(container);

    FeatureFlagsFeature.register(container);

    SystemInstallerFeature.register(container);

    TelemetryFeature.register(container);

    container.register(ErrorOverlayNetworkErrorHandler).inSingletonScope();

    ToolsFeature.register(container);

    TextToLexicalToolFeature.register(container);

    ConfirmationFeature.register(container);

    ClipboardFeature.register(container);

    return container;
}
