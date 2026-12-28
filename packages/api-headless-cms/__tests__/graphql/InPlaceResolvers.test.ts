import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { buildSchema } from "graphql";
import { GraphQLScalarType } from "graphql";
import { webinyScalars } from "~/graphql/scalars/webinyScalars.js";
import { InPlaceResolvers } from "~/graphql/InPlaceResolvers.js";

const createSchema = (typeDefs: string) => {
    return buildSchema(/* GraphQL */ `
        scalar Number

        enum Sort {
            asc
            desc
        }

        input Filter {
            number: Number
        }

        ${typeDefs}
    `);
};

describe("in-place resolvers", () => {
    it.each([
        ["an argument", "type Query { list(limit: Number = 5): String }"],
        ["a list argument", "type Query { list(limits: [Number!]! = [5]): String }"],
        ["an interface argument", "interface Node { list(limit: Number = 5): String }"],
        ["an input field", "input Page { limit: Number = 5 }"],
        ["an input object", "type Query { list(filter: Filter = { number: 5 }): String }"],
        ["a directive argument", "directive @cost(value: Number = 5) on FIELD_DEFINITION"]
    ])("should not be safe with a default on %s", (_, typeDefs) => {
        expect(InPlaceResolvers.for(createSchema(typeDefs), {}).isSafe()).toBe(false);
    });

    it.each([
        ["no default", "type Query { list(limit: Number): String }"],
        ["a null default", "type Query { list(limit: Number = null): String }"],
        ["a built-in scalar", "type Query { list(all: Boolean = true, limit: Int = 5): String }"],
        ["an enum", "type Query { list(sort: Sort = asc): String }"]
    ])("should be safe with %s", (_, typeDefs) => {
        expect(InPlaceResolvers.for(createSchema(typeDefs), {}).isSafe()).toBe(true);
    });

    it.each([
        ["an object", { serialize: String }],
        ["an object with prefixed methods", { __parseValue: String }],
        ["a scalar type", new GraphQLScalarType({ name: "Number" })]
    ])("should not be safe with an extension's scalar defined as %s", (_, scalar) => {
        const schema = createSchema("type Query { list: String }");
        expect(InPlaceResolvers.for(schema, { Number: scalar }).isSafe()).toBe(false);
    });

    it("should be safe with Webiny's own scalars and field resolvers", () => {
        const schema = createSchema("type Query { list: String }");
        const resolvers = { ...webinyScalars, Query: { list: () => "list" } };
        expect(InPlaceResolvers.for(schema, resolvers).isSafe()).toBe(true);
    });
});
