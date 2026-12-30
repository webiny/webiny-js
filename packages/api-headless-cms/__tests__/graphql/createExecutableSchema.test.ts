import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { graphql } from "graphql";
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
        "should point at the line of a build error in development or with DEBUG=true: $env, DEBUG=$debug",
        ({ env, debug, hasLines }) => {
            vi.stubEnv("NODE_ENV", env);
            vi.stubEnv("DEBUG", debug);

            const error = catchError(() => {
                return createSchemaFromTypeDefs(/* GraphQL */ `
                    extend type Query {
                        old: String @deprecated(reason: 5)
                    }
                `);
            });
            expect(error.message).toBe('Argument "reason" has invalid value 5.');
            expect(Array.isArray(error.locations)).toBe(hasLines);
        }
    );

    const mistakes = [
        {
            name: "a field defined twice",
            typeDefs: "type Book { title: String title: Int }",
            message: 'Field "Book.title" can only be defined once.'
        },
        {
            name: "an unknown directive",
            typeDefs: "type Book { title: String @nope }",
            message: 'Unknown directive "@nope".'
        },
        {
            name: "an extension of a missing type",
            typeDefs: "extend type Book { title: String } extend type Book { isbn: String }",
            message: 'Cannot extend type "Book" because it is not defined.'
        },
        {
            name: "an interface that isn't fulfilled",
            typeDefs: "interface Node { id: ID! } type Book implements Node { title: String }",
            message: "Interface field Node.id expected but Book does not provide it."
        }
    ];

    // Some are reported while building, the others at the first request.
    const query = async (typeDefs: string, alwaysCheck?: boolean) => {
        const plugins = [
            createBaseContentSchema(),
            createCmsGraphQLSchemaPlugin({
                typeDefs: `extend type Query { ok: String } ${typeDefs}`,
                resolvers: { Query: { ok: () => "fine" } }
            })
        ];
        const schema = createExecutableSchema({ plugins, alwaysCheck });
        const { data, errors } = await graphql({ schema, source: "{ ok }" });
        if (errors) {
            throw errors[0];
        }
        return data;
    };

    describe.each([
        { env: "development", debug: "undefined" },
        { env: "production", debug: "true" }
    ])("with NODE_ENV=$env and DEBUG=$debug", ({ env, debug }) => {
        it.each(mistakes)("should report $name", async ({ typeDefs, message }) => {
            vi.stubEnv("NODE_ENV", env);
            vi.stubEnv("DEBUG", debug);

            await expect(query(typeDefs)).rejects.toThrow(message);
        });
    });

    describe("in production", () => {
        beforeEach(() => {
            vi.stubEnv("NODE_ENV", "production");
            vi.stubEnv("DEBUG", "undefined");
        });

        it.each(mistakes)("should keep working despite $name", async ({ typeDefs }) => {
            expect(await query(typeDefs)).toEqual({ ok: "fine" });
        });

        it.each(mistakes)(
            "should still report $name when always checking",
            async ({ typeDefs, message }) => {
                await expect(query(typeDefs, true)).rejects.toThrow(message);
            }
        );

        it.each([
            ["a syntax error", "type Book {", "Syntax Error"],
            ["an unknown type", "type Book { author: Author }", 'Unknown type: "Author".'],
            ["parts that disagree on a field", "extend type Query { ok: Int }", "different type"]
        ])("should still refuse %s", async (_, typeDefs, message) => {
            await expect(query(typeDefs)).rejects.toThrow(message);
        });

        it("should still refuse a resolver without a field", () => {
            const plugin = createCmsGraphQLSchemaPlugin({
                typeDefs: "extend type Query { ok: String }",
                resolvers: { Query: { gone: () => "gone" } }
            });

            expect(() => {
                return createExecutableSchema({ plugins: [createBaseContentSchema(), plugin] });
            }).toThrow("Query.gone defined in resolvers, but not in schema");
        });
    });

    it("should drop the parsed SDL", () => {
        const schema = createSchemaFromTypeDefs("extend type Query { ok: String }");
        expect(findParsedSdl(schema)).toEqual([]);
    });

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
