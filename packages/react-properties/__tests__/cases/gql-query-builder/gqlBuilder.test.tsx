import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import React from "react";
import { format } from "oxfmt";
import { render } from "@testing-library/react";
import { Properties } from "~/index";
import { toObject } from "~/index";
import { getLastCall } from "~tests/utils";
import { flush } from "~tests/utils";
import type { Operation } from "./components";
import { Query } from "./components";
import { Field } from "./components";
import { Variable } from "./components";
import { InlineFragment } from "./components";
import { generateQuery } from "./generateQuery";

const prettyGql = async (query: string) => {
    return (await format("query.graphql", query.trim())).code;
};

const ListPagesQuery = () => {
    return (
        <Query name={"ListPages"}>
            <Field name={"listPages"}>
                <Field name={"data"}>
                    <Field name={"id"} />
                    <Field name={"title"} />
                    <Field name={"content"}>
                        <InlineFragment name={"TextHeader"}>
                            <Field name={"title"} />
                            <Field name={"subtitle"} />
                        </InlineFragment>
                        <InlineFragment name={"ImageHeader"}>
                            <Field name={"title"} />
                            <Field name={"image"} />
                        </InlineFragment>
                    </Field>
                </Field>
                <Variable
                    name={"where"}
                    type={"ListPagesWhereInput"}
                    required={false}
                    alias={"listPagesWhere"}
                />
            </Field>
        </Query>
    );
};

const ModifyListPagesQuery = () => {
    return (
        <Query name={"ListPages"}>
            <Field name={"listPages"}>
                <Field name={"data"}>
                    <Field name={"customField"} alias={"extraData"}>
                        <Variable name={"limit"} type={"Number"} required={true} />
                    </Field>
                </Field>
                <Field name={"error"}>
                    <Field name={"data"} />
                    <Field name={"code"} />
                    <Field name={"message"} />
                </Field>
            </Field>
        </Query>
    );
};

const renderElement = async (element: React.JSX.Element): Promise<{ operations: Operation[] }> => {
    const onChange = vi.fn();

    const view = <Properties onChange={onChange}>{element}</Properties>;

    render(view);
    await flush();

    const properties = getLastCall(onChange);
    return toObject(properties);
};

describe("GQL Query Builder", () => {
    it("should generate a query definition", async () => {
        const data = await renderElement(
            <>
                <ListPagesQuery />
                <ModifyListPagesQuery />
            </>
        );

        expect(data).toEqual({
            operations: [
                {
                    type: "query",
                    operationName: "ListPages",
                    selection: [
                        {
                            name: "listPages",
                            type: "field",
                            selection: [
                                {
                                    name: "data",
                                    type: "field",
                                    selection: [
                                        {
                                            name: "id",
                                            type: "field"
                                        },
                                        {
                                            name: "title",
                                            type: "field"
                                        },
                                        {
                                            name: "content",
                                            type: "field",
                                            selection: [
                                                {
                                                    name: "TextHeader",
                                                    type: "inlineFragment",
                                                    selection: [
                                                        {
                                                            name: "title",
                                                            type: "field"
                                                        },
                                                        {
                                                            name: "subtitle",
                                                            type: "field"
                                                        }
                                                    ]
                                                },
                                                {
                                                    name: "ImageHeader",
                                                    type: "inlineFragment",
                                                    selection: [
                                                        {
                                                            name: "title",
                                                            type: "field"
                                                        },
                                                        {
                                                            name: "image",
                                                            type: "field"
                                                        }
                                                    ]
                                                }
                                            ]
                                        },
                                        {
                                            alias: "extraData",
                                            name: "customField",
                                            type: "field",
                                            variables: [
                                                {
                                                    name: "limit",
                                                    required: true,
                                                    type: "Number"
                                                }
                                            ]
                                        }
                                    ]
                                },
                                {
                                    name: "error",
                                    type: "field",
                                    selection: [
                                        {
                                            name: "data",
                                            type: "field"
                                        },
                                        {
                                            name: "code",
                                            type: "field"
                                        },
                                        {
                                            name: "message",
                                            type: "field"
                                        }
                                    ]
                                }
                            ],
                            variables: [
                                {
                                    name: "where",
                                    alias: "listPagesWhere",
                                    type: "ListPagesWhereInput",
                                    required: false
                                }
                            ]
                        }
                    ],
                    variables: [
                        {
                            name: "listPagesWhere",
                            type: "ListPagesWhereInput",
                            required: false
                        },
                        {
                            name: "limit",
                            required: true,
                            type: "Number"
                        }
                    ]
                }
            ]
        });
    });

    it("should generate a GraphQL query string", async () => {
        const { operations } = await renderElement(
            <>
                <ListPagesQuery />
                <ModifyListPagesQuery />
            </>
        );

        const listPagesQueryDefinition = operations.find(
            op => op.operationName === "ListPages"
        ) as Operation;

        const query = generateQuery(listPagesQueryDefinition);

        expect(await prettyGql(query)).toEqual(
            await prettyGql(/* GraphQL */ `
                query ListPages($listPagesWhere: ListPagesWhereInput, $limit: Number!) {
                    listPages(where: $listPagesWhere) {
                        data {
                            id
                            title
                            content {
                                ... on TextHeader {
                                    title
                                    subtitle
                                }
                                ... on ImageHeader {
                                    title
                                    image
                                }
                            }
                            extraData: customField(limit: $limit)
                        }
                        error {
                            data
                            code
                            message
                        }
                    }
                }
            `)
        );
    });
});
