import { ApiLambdaFunction } from "./ApiLambdaFunction.js";
import { OpenSearch } from "./OpenSearch.js";
import { AuroraPostgresCluster } from "./AuroraPostgresCluster.js";
import { ExternalPostgres } from "./ExternalPostgres.js";
import { type ExtensionDefinitionModel } from "@webiny/project/defineExtension";

const definitions = [
    ApiLambdaFunction.def,
    OpenSearch.def,
    AuroraPostgresCluster.def,
    ExternalPostgres.def
] as unknown as ExtensionDefinitionModel<any>[];

export default definitions;
