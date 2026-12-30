import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { test } from "vitest";
import { vi } from "vitest";
import type { GraphQLSchema } from "graphql";
import useGqlHandler from "./useGqlHandler.js";
import { findParsedSdl } from "./findParsedSdl.js";
import { CoreGraphQLSchemaFactory } from "~/graphql/abstractions.js";
import type { GraphQLSchemaBuilder } from "~/features/GraphQLSchemaBuilder/abstractions.js";

const validTypeDefs = /* GraphQL */ `
    "Marks who may read a field."
    directive @access(role: Role = READER) on FIELD_DEFINITION | OBJECT

    scalar Slug

    enum Role {
        READER
        WRITER @deprecated(reason: "Use READER.")
    }

    interface Node {
        id(short: Boolean): ID!
    }

    type Book implements Node @access(role: READER) {
        id(short: Boolean): ID!
        title(length: Int = 10): String
    }

    type Author implements Node {
        id(short: Boolean): ID!
    }

    extend type Author {
        name: String
    }

    union Item = Book | Author

    input Filter {
        slug: Slug
        role: Role = READER
    }

    extend type Query {
        "Lists the items."
        items(filter: Filter): [Item!]
        greeting: String
    }

    extend type Mutation {
        noop: Boolean
    }
`;

// Book misses the "id" of Node, which graphql only finds at the first request.
const invalidTypeDefs = /* GraphQL */ `
    interface Node {
        id: ID!
    }

    type Book implements Node {
        title: String
    }

    extend type Query {
        greeting: String
    }

    extend type Mutation {
        noop: Boolean
    }
`;

const setup = (typeDefs = validTypeDefs) => {
    const schemas: GraphQLSchema[] = [];

    class SchemaFactory implements CoreGraphQLSchemaFactory.Interface {
        async execute(builder: GraphQLSchemaBuilder.Interface) {
            builder.addTypeDefs(typeDefs);
            builder.addResolver({
                path: "Query.greeting",
                resolver: () => {
                    return ({ info }) => {
                        schemas.push(info.schema);
                        return "Hello";
                    };
                }
            });
            return builder;
        }
    }

    const SchemaFactoryImplementation = CoreGraphQLSchemaFactory.createImplementation({
        implementation: SchemaFactory,
        dependencies: []
    });

    const { invoke } = useGqlHandler({
        setup: [container => container.register(SchemaFactoryImplementation)]
    });

    return { invoke, schemas };
};

describe("parsed SDL of the main API schema", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test.each([
        { env: "development", debug: "undefined" },
        { env: "production", debug: "undefined" },
        { env: "production", debug: "true" }
    ])("is dropped once built: $env, DEBUG=$debug", async ({ env, debug }) => {
        vi.stubEnv("NODE_ENV", env);
        vi.stubEnv("DEBUG", debug);
        const { invoke, schemas } = setup();

        const [body] = await invoke({ body: { query: "{ greeting }" } });

        expect(body).toEqual({ data: { greeting: "Hello" } });
        expect(schemas).toHaveLength(1);
        expect(findParsedSdl(schemas[0])).toEqual([]);
    });

    test.each([
        { env: "development", debug: "undefined" },
        { env: "production", debug: "true" }
    ])(
        "points at the line of a schema mistake in development or with DEBUG=true: $env, DEBUG=$debug",
        async ({ env, debug }) => {
            vi.stubEnv("NODE_ENV", env);
            vi.stubEnv("DEBUG", debug);
            const { invoke } = setup(invalidTypeDefs);

            const [body] = await invoke({ body: { query: "{ greeting }" } });

            expect(body.errors).toHaveLength(1);
            expect(body.errors[0].message).toBe(
                "Interface field Node.id expected but Book does not provide it."
            );
            expect(body.errors[0].locations).toEqual([
                { line: 5, column: 9 },
                { line: 8, column: 5 }
            ]);
        }
    );

    test.each(["undefined", "false"])(
        "keeps answering in production despite a schema mistake: DEBUG=%s",
        async debug => {
            vi.stubEnv("NODE_ENV", "production");
            vi.stubEnv("DEBUG", debug);
            const { invoke } = setup(invalidTypeDefs);

            const [body] = await invoke({ body: { query: "{ greeting }" } });

            expect(body).toEqual({ data: { greeting: "Hello" } });
        }
    );

    test("isn't needed for descriptions, defaults and deprecations", async () => {
        const { invoke } = setup();

        const [body] = await invoke({
            body: {
                query: /* GraphQL */ `
                    {
                        query: __type(name: "Query") {
                            fields {
                                name
                                description
                            }
                        }
                        role: __type(name: "Role") {
                            enumValues(includeDeprecated: true) {
                                name
                                deprecationReason
                            }
                        }
                        filter: __type(name: "Filter") {
                            inputFields {
                                name
                                defaultValue
                            }
                        }
                        author: __type(name: "Author") {
                            fields {
                                name
                            }
                        }
                    }
                `
            }
        });

        expect(body).toEqual({
            data: {
                query: {
                    fields: [
                        { name: "items", description: "Lists the items." },
                        { name: "greeting", description: null }
                    ]
                },
                role: {
                    enumValues: [
                        { name: "READER", deprecationReason: null },
                        { name: "WRITER", deprecationReason: "Use READER." }
                    ]
                },
                filter: {
                    inputFields: [
                        { name: "slug", defaultValue: null },
                        { name: "role", defaultValue: "READER" }
                    ]
                },
                author: { fields: [{ name: "id" }, { name: "name" }] }
            }
        });
    });
});
