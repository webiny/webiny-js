import { GatewayError } from "@webiny/app/errors/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import {
    VALIDATE_IMPORT_STRUCTURE,
    type ValidateImportStructureResponse,
    type ImportStructureVariables
} from "~/presentation/importContentModels/graphql.js";
import {
    ValidateImportGateway as GatewayAbstraction,
    type ImportModelsData
} from "./abstractions.js";

class ValidateImportGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute(data: ImportModelsData): GatewayAbstraction.Return {
        const { data: result } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<
                ValidateImportStructureResponse,
                ImportStructureVariables
            >({
                query: VALIDATE_IMPORT_STRUCTURE,
                variables: { data }
            });

            return response.validateImportStructure;
        });

        if (!result) {
            throw new GatewayError({ message: "Could not validate import structure." });
        }

        return result;
    }
}

export const ValidateImportGateway = GatewayAbstraction.createImplementation({
    implementation: ValidateImportGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
