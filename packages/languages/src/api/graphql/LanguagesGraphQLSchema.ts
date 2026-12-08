import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { ListLanguagesUseCase } from "~/api/features/ListLanguages/index.js";
import { CoreGraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.core.js";

class LanguagesGraphQLSchemaImpl implements CoreGraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("languages/LanguagesGraphQLSchemaImpl");

    async execute(
        builder: CoreGraphQLSchemaFactory.SchemaBuilder
    ): Promise<CoreGraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type LanguagesQuery {
                listLanguages: LanguagesListResponse!
            }

            type Language {
                id: ID!
                code: String!
                name: String!
                direction: String
                isDefault: Boolean
                enabled: Boolean
            }

            type LanguagesListResponse {
                data: [Language!]
                error: LanguagesError
            }

            type LanguagesError {
                code: String!
                message: String!
                data: JSON
            }

            extend type Query {
                languages: LanguagesQuery
            }
        `);

        // Namespace resolver
        builder.addResolver({
            path: "Query.languages",
            resolver: () => {
                return () => ({});
            }
        });

        // List languages resolver
        builder.addResolver({
            path: "LanguagesQuery.listLanguages",
            dependencies: [ListLanguagesUseCase],
            resolver: (listLanguages: ListLanguagesUseCase.Interface) => {
                return async () => {
                    const result = await listLanguages.execute();

                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }

                    return new Response(result.value);
                };
            }
        });

        return builder;
    }
}

export const LanguagesGraphQLSchema = CoreGraphQLSchemaFactory.createImplementation({
    implementation: LanguagesGraphQLSchemaImpl,
    dependencies: []
});
