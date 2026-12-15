import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import { PreviewListNodesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { PreviewListNodesGateway } from "./PreviewListNodesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(PreviewListNodesGateway);
    return container.resolve(GatewayAbstraction);
};

const nodes: EditorNode[] = [{ id: "n1", type: "list", data: {}, extensions: {}, children: [] }];

const previews: ListNodePreview[] = [
    {
        nodeId: "n1",
        nodes: [{ key: "k1", title: "One", url: "/one", reason: null }],
        totalCount: null,
        queryError: { code: "BAD", field: "pageSize", message: "Too large." },
        issues: [{ path: "nodes.n1.data.where.title", code: "invalidData", message: "Too long." }]
    }
];

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("menu-1", nodes);
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("PreviewListNodesGateway", () => {
    it("sends previewListNodes with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { previewListNodes: { data: previews, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1", nodes)).resolves.toEqual(previews);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("previewListNodes(input: $input)");
        expect(params.query).toMatch(/issues\s*{\s*path\s+code\s+message\s*}/);
        expect(params.variables).toEqual({ input: { menuId: "menu-1", nodes } });
    });

    it("does not call the client for an empty node list", async () => {
        const execute = vi.fn();
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1", [])).resolves.toEqual([]);

        expect(execute).not.toHaveBeenCalled();
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                previewListNodes: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotAuthorized",
                        message: "Refused.",
                        data: { menuId: "menu-1" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/NotAuthorized");
        expect(error.data).toEqual({ menuId: "menu-1" });
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
