import { addResolversToSchema } from "@graphql-tools/schema";
import { mergeResolvers } from "@graphql-tools/merge";
import { mergeTypeDefs } from "@graphql-tools/merge";
import { buildSchema } from "graphql";
import { GraphQLScalarType } from "graphql";
import { Kind } from "graphql";
import { parse } from "graphql";
import type { GraphQLSchema } from "graphql";
import { describe } from "vitest";
import { expect } from "vitest";
import { test } from "vitest";
import { ResolverAttachment } from "~/executableSchema/index.js";
import { ResolverMaps } from "~/executableSchema/index.js";
import { TypeDefinitions } from "~/executableSchema/index.js";

const document = parse("extend type Query { fromDocument: String }", { noLocation: true });

const cloneTypeDefs = (typeDefs: any): any => {
    if (Array.isArray(typeDefs)) {
        return typeDefs.map(cloneTypeDefs);
    }
    return typeDefs.kind === Kind.DOCUMENT ? structuredClone(typeDefs) : typeDefs;
};

/*
 * These replace functions of graphql-tools with something faster, so each result is compared with the library's.
 */
describe("merging type definitions", () => {
    test.each<[string, any]>([
        ["one text", "type Query { a: String }"],
        ["root types in parts", ["type Query", "extend type Query { a: Int }", "type Mutation"]],
        [
            "many parts, with other types between them",
            [
                "type Query type Book { id: ID }",
                "extend type Query { a: Book } input Filter { a: Int }",
                "extend type Query { b: String } extend type Book { title: String }",
                "extend input Filter { b: Int = 5 } extend type Query { c: String }"
            ]
        ],
        ["enum parts", ["enum E { A B }", "extend enum E { C }", "extend enum E { D E }"]],
        ["only extensions", ["extend type Query { a: Int }", "extend type Query { b: Int }"]],
        [
            "descriptions",
            ['"First" type A { a: Int }', '"Second" type A { b: Int }', "type A { c: Int }"]
        ],
        ["the same text twice", ["type A { a: Int @x }", "type A { a: Int @x }", "enum E { A }"]],
        ["the same field twice", ["type A { a: Int }", "extend type A { a: Int! b: Int }"]],
        [
            "the same field twice in one part",
            ["type A { a: Int a: Int }", "extend type A { b: Int }"]
        ],
        ["the same enum value twice", ["enum E { A B }", "extend enum E { B C }"]],
        [
            "directives and interfaces",
            [
                "directive @tag(name: String) repeatable on OBJECT interface I { a: Int }",
                'type A implements I @tag(name: "1") @tag(name: "2") { a: Int }',
                'extend type A @tag(name: "3") { b: Int }'
            ]
        ],
        [
            "unions and interfaces",
            [
                "union U = A",
                "extend union U = B",
                "interface I { a: Int }",
                "extend interface I { b: Int }"
            ]
        ],
        ["a directive after types", ["type A { a: Int }", "directive @x on OBJECT"]],
        [
            "a schema definition",
            ["schema { query: Root }", "type Root { a: Int }", "type Mutation"]
        ],
        ["documents and nested lists", [["type Query", [document]], document]],
        ["a function", [() => "type Query { a: Int }", "extend type Query { b: Int }"]],
        ["a schema", [buildSchema("type Query { a: Int }"), "extend type Query { b: Int }"]]
    ])("gives the library's result for %s", (_, typeDefs) => {
        for (const noLocation of [true, false]) {
            // The library changes the nodes it merges.
            const expected = mergeTypeDefs(cloneTypeDefs(typeDefs), { noLocation });
            const actual = TypeDefinitions.from(cloneTypeDefs(typeDefs)).toDocument({ noLocation });
            expect(actual).toEqual(expected);
        }
    });

    test("fails like the library when two parts disagree on a field", () => {
        const typeDefs = ["type A { a: Int }", "extend type A { a: String }"];
        expect(() => TypeDefinitions.from(typeDefs).toDocument({ noLocation: true })).toThrow(
            'Unable to merge GraphQL type "A": Field "a" already defined with a different type.'
        );
    });
});

describe("merging resolvers", () => {
    const a = () => "a";
    const b = () => "b";
    const Slug = new GraphQLScalarType({ name: "Slug" });

    test.each<[string, any[]]>([
        ["no maps", []],
        ["one map", [{ Query: { a } }]],
        ["different fields", [{ Query: { a } }, { Query: { b } }, { Book: { a } }]],
        ["the same field", [{ Query: { a } }, { Query: { a: b } }, { Query: { b } }]],
        ["a field left undefined", [{ Query: { a, b } }, { Query: { a: undefined } }]],
        ["a scalar", [{ Slug }, { Query: { a } }, { Query: { b } }]],
        ["a scalar defined twice", [{ Slug }, { Slug: { serialize: a } }]],
        [
            "resolve and subscribe",
            [{ Query: { a: { resolve: a } } }, { Query: { a: { subscribe: b } } }]
        ],
        ["a function replaced by an object", [{ Query: { a } }, { Query: { a: { resolve: b } } }]],
        ["a key the library skips", [{ Query: { a } }, { Query: { constructor: b, b } }]],
        ["nested lists and gaps", [{ Query: { a } }, [{ Query: { b } }, { Book: { a } }], null]]
    ])("gives the library's result for %s", (_, maps) => {
        // The library copies the methods of every object onto a new prototype, which nothing reads.
        const toPlain = (value: any): any => {
            const isMap =
                value && typeof value === "object" && !(value instanceof GraphQLScalarType);
            return isMap
                ? Object.fromEntries(
                      Object.entries(value).map(([key, item]) => [key, toPlain(item)])
                  )
                : value;
        };
        expect(toPlain(ResolverMaps.from(maps).merge())).toEqual(toPlain(mergeResolvers(maps)));
    });

    test("doesn't add anything to the maps it's given", () => {
        const first = { Query: { a } };
        ResolverMaps.from([first, { Query: { b } }, { Query: { a: b } }]).merge();
        expect(first).toEqual({ Query: { a } });
    });
});

const typeDefs = /* GraphQL */ `
    directive @limit(max: Int = 5) on FIELD_DEFINITION

    "From the SDL."
    scalar Slug

    enum Sort {
        ASC
        DESC
    }

    interface Node {
        id: ID
        kind(sort: Sort = ASC): String
    }

    type Book implements Node {
        id: ID
        kind(sort: Sort = ASC): String
        slug: Slug
    }

    union Item = Book

    type Query {
        books(first: Int = 10, ids: [ID!] = ["1"]): [Book]
        item: Item
        now: String
    }
`;

// Everything a resolver can change, without the parsed SDL.
const describeSchema = (schema: GraphQLSchema) => {
    const types = Object.values<any>(schema.getTypeMap()).filter(type => {
        return !type.name.startsWith("__");
    });
    return types.map(type => {
        const fields = Object.values<any>(type.getFields?.() ?? {}).map(field => {
            const { astNode, resolve, args, ...rest } = field;
            return {
                ...rest,
                type: String(field.type),
                // The functions are bound to their type, so they're compared by what they do.
                resolve: resolve && [resolve.name, resolve()],
                args: args?.map((arg: any) => [arg.name, String(arg.type), arg.defaultValue])
            };
        });
        const values = type.getValues?.().map(({ astNode, ...value }: any) => value);
        const { name, description, resolveType, isTypeOf } = type;
        const { serialize, parseValue, parseLiteral, extensions } = type;
        return {
            ...{ name, description, resolveType, isTypeOf, extensions, fields, values },
            // GraphQL creates a new parseLiteral for each scalar without one of its own.
            ...{ serialize, parseValue, parseLiteral: parseLiteral?.toString() }
        };
    });
};

describe("attaching resolvers", () => {
    const now = () => "now";

    test.each<[string, any]>([
        ["no resolvers", {}],
        ["functions", { Query: { now, books: () => [] }, Book: { slug: () => "slug" } }],
        ["resolve and subscribe", { Query: { now: { resolve: now, subscribe: now } } }],
        ["other properties of a field", { Query: { now: { resolve: now, description: "Now" } } }],
        ["resolvers of an interface", { Node: { id: () => "1", kind: now, __resolveType: now } }],
        ["resolvers of a union", { Item: { __resolveType: now } }],
        ["the type of an object", { Book: { __isTypeOf: now } }],
        ["values of an enum", { Sort: { ASC: 1, DESC: -1 }, Query: { now } }],
        ["a scalar", { Slug: new GraphQLScalarType({ name: "Slug", serialize: now }) }],
        ["a scalar with another name", { Slug: new GraphQLScalarType({ name: "Handle" }) }],
        ["methods of a scalar", { Slug: { __parseValue: now, serialize: now }, Query: { now } }]
    ])("gives the library's result for %s", (_, resolvers) => {
        for (const inheritResolversFromInterfaces of [true, false]) {
            const expected = addResolversToSchema({
                schema: buildSchema(typeDefs),
                resolvers,
                inheritResolversFromInterfaces,
                updateResolversInPlace: true
            });
            const actual = ResolverAttachment.to(buildSchema(typeDefs)).attach(resolvers, {
                inheritResolversFromInterfaces
            });
            expect(describeSchema(actual)).toEqual(describeSchema(expected));
        }
    });

    test("gives the library's result when a default value goes through a scalar", () => {
        const sdl = "type Query { list(limit: Slug = 5): String } scalar Slug";
        const resolvers = { Slug: { serialize: (value: unknown) => `slug-${value}` } };
        const expected = addResolversToSchema({
            schema: buildSchema(sdl),
            resolvers,
            updateResolversInPlace: true
        });
        const actual = ResolverAttachment.to(buildSchema(sdl)).attach(resolvers);
        expect(describeSchema(actual)).toEqual(describeSchema(expected));

        const [limit] = actual.getQueryType()!.getFields().list.args;
        expect(limit.defaultValue).toBe("slug-5");
    });

    test("keeps the other resolvers of a type in `this`", () => {
        const resolvers = {
            Query: {
                now(this: any) {
                    return this.item();
                },
                item: () => "item"
            }
        };
        const schema = ResolverAttachment.to(buildSchema(typeDefs)).attach(resolvers);
        const resolve = schema.getQueryType()?.getFields().now.resolve as any;
        expect(resolve()).toBe("item");
    });

    test.each<[string, any, string]>([
        ["type", { Gone: { now } }, '"Gone" defined in resolvers, but not in schema'],
        ["field", { Query: { gone: now } }, "Query.gone defined in resolvers, but not in schema"],
        ["resolver", { Query: { now: undefined } }, "Query.now must be object or function"]
    ])("fails like the library on a missing %s", (_, resolvers, message) => {
        expect(() => ResolverAttachment.to(buildSchema(typeDefs)).attach(resolvers)).toThrow(
            message
        );
    });
});

describe("default values that go through a scalar", () => {
    test.each([
        [true, "type Query { list(limit: Slug = 5): String } scalar Slug"],
        [true, "input Page { limit: [Slug] = [5] } scalar Slug"],
        [false, typeDefs]
    ])("are found: %s", (expected, sdl) => {
        expect(ResolverAttachment.to(buildSchema(sdl)).hasScalarDefault()).toBe(expected);
    });
});
