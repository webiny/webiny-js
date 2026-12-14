import { registerExtensionImplementation } from "@webiny/project/extensions/hosting/index.js";
import { ApiLambdaFunction as ApiLambdaFunctionSpec } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiRoute as ApiRouteSpec } from "@webiny/project/extensions/api/index.js";
import { OpenSearch as OpenSearchSpec } from "@webiny/project-extensions-aws/extensions/index.js";
import { AuroraPostgresCluster as AuroraPostgresClusterSpec } from "@webiny/project-extensions-aws/extensions/index.js";
import { SupabaseDatabase as SupabaseDatabaseSpec } from "@webiny/project-extensions-aws/extensions/index.js";
import { ApiLambdaFunction } from "./ApiLambdaFunction.js";
import { ApiRoute } from "./ApiRoute.js";
import { OpenSearch } from "./OpenSearch.js";
import { AuroraPostgresCluster } from "./AuroraPostgresCluster.js";
import { SupabaseDatabase } from "./SupabaseDatabase.js";

/*
 * The shared namespaces in `@webiny/extensions` (exported through `webiny/extensions`) only hold
 * specs of these extensions, because what they render depends on code from this package. Running
 * this module makes the shared `Infra.OpenSearch`, `Api.Route` and `Infra.Api.LambdaFunction`, and
 * the internal Aurora cluster `Infra.AuroraPostgres` renders, and the internal Supabase database
 * `Infra.Supabase` renders, render the full components below. `ProjectAws.tsx` imports it,
 * so it runs before any project config renders.
 */
registerExtensionImplementation("aws", OpenSearchSpec, OpenSearch);
registerExtensionImplementation("aws", AuroraPostgresClusterSpec, AuroraPostgresCluster);
registerExtensionImplementation("aws", SupabaseDatabaseSpec, SupabaseDatabase);
registerExtensionImplementation("aws", ApiRouteSpec, ApiRoute);
registerExtensionImplementation("aws", ApiLambdaFunctionSpec, ApiLambdaFunction);
