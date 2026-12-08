import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import { IMPORT_STRUCTURE } from "~/presentation/importContentModels/graphql.js";
import { type ImportStructureResponse } from "~/presentation/importContentModels/graphql.js";
import { type ImportStructureVariables } from "~/presentation/importContentModels/graphql.js";
import { ImportModelsGateway as GatewayAbstraction } from "./abstractions.js";
import { type ImportModelsData } from "./abstractions.js";

class ImportModelsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute(data: ImportModelsData): GatewayAbstraction.Return {
        const { data: result } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<
                ImportStructureResponse,
                ImportStructureVariables
            >({
                query: IMPORT_STRUCTURE,
                variables: { data }
            });

            return response.importStructure;
        });

        if (!result) {
            throw new GatewayError({ message: "Could not import structure." });
        }

        return result;
    }
}

export const ImportModelsGateway = GatewayAbstraction.createImplementation({
    implementation: ImportModelsGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
