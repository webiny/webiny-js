import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestListNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { PREVIEW_LIST_NODES } from "./menuQueries.js";

const listNode = {
    id: "list-one",
    type: "testList",
    title: "List",
    data: {
        totalCount: 3,
        items: [
            { key: "a", title: "A", url: "/a", watchIds: [] },
            { key: "b", title: "B", watchIds: [] }
        ]
    },
    extensions: {},
    children: []
};

describe("Navigation list node preview GraphQL", () => {
    const handler = useGraphQLHandler({
        register: container => {
            container.register(TestLinkNodeType);
            container.register(TestListNodeType);
        }
    });

    const run = async (variables: Record<string, unknown>) => {
        const [response] = await handler.invoke({ body: { query: PREVIEW_LIST_NODES, variables } });
        return response.data.navigationMenus.previewListNodes;
    };

    beforeEach(() => {
        resetBuildNodeTypeCalls();
    });

    it("previews unsaved list nodes", async () => {
        const { data, error } = await run({
            input: {
                language: "de",
                nodes: [listNode, { ...listNode, id: "link-one", type: "testLink", data: {} }]
            }
        });
        expect(error).toBeNull();
        expect(data).toEqual([
            {
                nodeId: "list-one",
                nodes: [
                    { key: "a", title: "A", url: "/a", path: "/a", reason: null },
                    { key: "b", title: "B", url: null, path: null, reason: "noUrl" }
                ],
                totalCount: 3,
                queryError: null,
                issues: []
            },
            {
                nodeId: "link-one",
                nodes: [],
                totalCount: null,
                queryError: null,
                issues: [
                    {
                        path: "type",
                        nodeId: "link-one",
                        code: "notAList",
                        message: expect.any(String)
                    }
                ]
            }
        ]);
    });

    it("returns the area of a query error", async () => {
        const { data, error } = await run({
            input: {
                nodes: [
                    {
                        ...listNode,
                        data: {
                            items: [],
                            error: {
                                code: "fieldRemoved",
                                field: "region",
                                area: "order",
                                message: "Gone."
                            }
                        }
                    }
                ]
            }
        });
        expect(error).toBeNull();
        expect(data[0].queryError).toEqual({
            code: "fieldRemoved",
            field: "region",
            area: "order",
            message: "Gone."
        });
    });

    it("returns a validation error for an empty node list", async () => {
        const { data, error } = await run({ input: { nodes: [] } });
        expect(data).toBeNull();
        expect(error.code).toBe("NavigationMenus/Menu/ValidationError");
    });
});
