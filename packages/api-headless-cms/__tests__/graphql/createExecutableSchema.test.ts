import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { graphql } from "graphql";
import { validateSchema } from "graphql";
import { GraphQLScalarType } from "graphql";
import { createExecutableSchema } from "~/graphql/createExecutableSchema.js";
import { createBaseContentSchema } from "~/graphql/schema/baseContentSchema.js";
import { createCmsGraphQLSchemaPlugin } from "~/plugins/index.js";
import { findParsedSdl } from "./schema/findParsedSdl.js";

const parseValue = (value: unknown) => `parsed ${value}`;
const serialize = (value: unknown) => `serialized ${value}`;

const createSchema = (scalar: any) => {
    return createExecutableSchema({
        plugins: [
            createBaseContentSchema(),
            createCmsGraphQLSchemaPlugin({
                typeDefs: /* GraphQL */ `
                    scalar Slug

                    extend type Query {
                        echo(slug: Slug = "default"): String
                    }
                `,
                resolvers: {
                    Slug: scalar,
                    Query: {
                        echo: (_: unknown, args: { slug: string }) => args.slug
                    }
                }
            })
        ]
    });
};

const createSchemaFromTypeDefs = (typeDefs: string) => {
    return createExecutableSchema({
        plugins: [
            createBaseContentSchema(),
            createCmsGraphQLSchemaPlugin({ typeDefs, resolvers: {} })
        ]
    });
};

const catchError = (cb: () => unknown): any => {
    try {
        cb();
    } catch (error) {
        return error;
    }
    throw new Error("Expected an error.");
};

describe("create executable schema", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it.each([
        { env: "development", debug: "undefined", hasLines: true },
        { env: "production", debug: "undefined", hasLines: false },
        { env: "production", debug: "false", hasLines: false },
        { env: "production", debug: "true", hasLines: true }
    ])(
        "should point at the line of a schema error in development or with DEBUG=true: $env, DEBUG=$debug",
        ({ env, debug, hasLines }) => {
            vi.stubEnv("NODE_ENV", env);
            vi.stubEnv("DEBUG", debug);

            // Found while building.
            const buildError = catchError(() => {
                return createSchemaFromTypeDefs(/* GraphQL */ `
                    extend type Query {
                        old: String @deprecated(reason: 5)
                    }
                `);
            });
            expect(buildError.message).toBe('Argument "reason" has invalid value 5.');
            expect(Array.isArray(buildError.locations)).toBe(hasLines);

            // Found at the first request.
            const schema = createSchemaFromTypeDefs(/* GraphQL */ `
                interface Node {
                    id: ID!
                }

                type Book implements Node {
                    title: String
                }

                extend type Query {
                    book: Book
                }
            `);
            const [requestError] = validateSchema(schema);
            expect(requestError.message).toBe(
                "Interface field Node.id expected but Book does not provide it."
            );
            expect(Array.isArray(requestError.locations)).toBe(hasLines);
            expect(findParsedSdl(schema)).toEqual([]);
        }
    );

    it.each([
        ["an object", { parseValue, serialize }],
        ["an object with prefixed methods", { __parseValue: parseValue, __serialize: serialize }],
        ["a scalar type", new GraphQLScalarType({ name: "Slug", parseValue, serialize })]
    ])("should parse every value of an extension's scalar defined as %s", async (_, scalar) => {
        const schema = createSchema(scalar);

        const result = await graphql({
            schema,
            source: /* GraphQL */ `
                query ($slug: Slug) {
                    inline: echo(slug: "inline")
                    variable: echo(slug: $slug)
                    byDefault: echo
                }
            `,
            variableValues: { slug: "variable" }
        });

        expect(result).toEqual({
            data: {
                inline: "parsed inline",
                variable: "parsed variable",
                byDefault: "parsed default"
            }
        });
        expect(findParsedSdl(schema)).toEqual([]);
    });

    it.each([
        ["Number", '"abc"', "abc"],
        ["Long", "1.5", 1.5],
        ["Date", '"2020-01-01T10:00:00Z"', "2020-01-01T10:00:00Z"],
        ["DateTime", '"2020-01-01"', "2020-01-01"],
        ["[Number!]", '["5", "abc"]', [5, "abc"]],
        ["Filter", '{ number: "abc" }', { number: "abc" }],
        ["Number", '"5"', 5],
        ["Date", '"2020-01-01"', new Date("2020-01-01")]
    ])(
        "should not change a default value with the scalar's serialize: %s = %s",
        async (type, value, expected) => {
            const echo = vi.fn();
            const schema = createExecutableSchema({
                plugins: [
                    createBaseContentSchema(),
                    createCmsGraphQLSchemaPlugin({
                        typeDefs: /* GraphQL */ `
                            input Filter {
                                number: Number
                            }

                            input FilterWithDefault {
                                value: ${type} = ${value}
                            }

                            extend type Query {
                                argument(value: ${type} = ${value}): String
                                inputField(filter: FilterWithDefault): String
                            }
                        `,
                        resolvers: {
                            Query: {
                                argument: (_: unknown, args: any) => echo(args.value),
                                inputField: (_: unknown, args: any) => echo(args.filter.value)
                            }
                        }
                    })
                ]
            });

            const result = await graphql({
                schema,
                source: "{ argument inputField(filter: {}) }"
            });

            expect(result.errors).toBeUndefined();
            expect(echo.mock.calls).toEqual([[expected], [expected]]);
        }
    );
});
