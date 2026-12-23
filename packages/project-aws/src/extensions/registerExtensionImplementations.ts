import { registerExtensionImplementation } from "@webiny/project/extensions/hosting/index.js";
import { ApiLambdaFunction as ApiLambdaFunctionSpec } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiRoute as ApiRouteSpec } from "@webiny/project/extensions/api/index.js";
import { OpenSearch as OpenSearchSpec } from "@webiny/project-extensions-aws/extensions/index.js";
import { AuroraPostgresCluster as AuroraPostgresClusterSpec } from "@webiny/project-extensions-aws/extensions/index.js";
import { ExternalPostgres as ExternalPostgresSpec } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiLambdaFunction } from "./ApiLambdaFunction.js";
import { ApiRoute } from "./ApiRoute.js";
import { OpenSearch } from "./OpenSearch.js";
import { AuroraPostgresCluster } from "./AuroraPostgresCluster.js";
import { ExternalPostgres } from "./ExternalPostgres.js";

/*
 * The shared namespaces in `@webiny/extensions` (exported through `webiny/extensions`) only hold
 * specs of these extensions, because what they render depends on code from this package. Running
 * this module makes the shared `Infra.Core.OpenSearch`, `Api.Route` and `Infra.Api.LambdaFunction`, and
 * the internal Aurora cluster `Infra.Core.AuroraPostgres` renders, and the internal external
 * Postgres a Postgres provider's extension renders, render the full components below.
 * `ProjectAws.tsx` imports it, so it runs before any project config renders.
 */
registerExtensionImplementation("aws", OpenSearchSpec, OpenSearch);
registerExtensionImplementation("aws", AuroraPostgresClusterSpec, AuroraPostgresCluster);
registerExtensionImplementation("aws", ExternalPostgresSpec, ExternalPostgres);
registerExtensionImplementation("aws", ApiRouteSpec, ApiRoute);
registerExtensionImplementation("aws", ApiLambdaFunctionSpec, ApiLambdaFunction);
