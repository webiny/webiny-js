import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { RestoreMenuNodesInput } from "./abstractions/index.js";
import { RestoreMenuNodesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { RestoreMenuNodesGateway } from "./RestoreMenuNodesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(RestoreMenuNodesGateway);
    return container.resolve(GatewayAbstraction);
};

const token: MenuEditToken = {
    systemStamp: "stamp-1",
    savedOn: "2026-01-01T00:00:00.000Z",
    latestRevisionId: "menu-1#0001",
    publishedRevisionId: null
};

const input: RestoreMenuNodesInput = { menuId: "menu-1", nodeIds: ["n1", "n2"], token };

const writeResult: MenuWriteResult = {
    menu: {
        id: "menu-1#0001",
        menuId: "menu-1",
        version: 1,
        status: "draft",
        locked: false,
        title: "Main",
        language: null,
        tree: [],
        settings: { baseUrl: "x" },
        savedOn: "2026-01-02T00:00:00.000Z",
        savedBy: null
    },
    token: { ...token, savedOn: "2026-01-02T00:00:00.000Z" },
    warnings: [],
    syncModeChanged: null
};

const { warnings: _warnings, ...apiData } = writeResult;

describe("RestoreMenuNodesGateway", () => {
    it("sends restoreMenuNodes with the three variables and maps the write result", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { restoreMenuNodes: { data: apiData, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute(input)).resolves.toEqual(writeResult);

        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("restoreMenuNodes(");
        expect(params.variables).toEqual({
            menuId: "menu-1",
            nodeIds: ["n1", "n2"],
            token
        });
    });

    it("maps warnings with language null and a null list to an empty list", async () => {
        const warning = { level: "menu", nodeId: null, key: "baseUrl", code: "C", message: "M" };
        const execute = vi
            .fn()
            .mockResolvedValueOnce({
                navigationMenus: {
                    restoreMenuNodes: { data: { ...apiData, warnings: [warning] }, error: null }
                }
            })
            .mockResolvedValueOnce({
                navigationMenus: {
                    restoreMenuNodes: { data: { ...apiData, warnings: null }, error: null }
                }
            });
        const gateway = createGateway(createFakeClient(execute));

        expect((await gateway.execute(input)).warnings).toEqual([{ ...warning, language: null }]);
        expect((await gateway.execute(input)).warnings).toEqual([]);
    });

    it("throws a GraphQL error as a GatewayError with its code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                restoreMenuNodes: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/Stale",
                        message: "Menu is stale.",
                        data: { cause: "saved-elsewhere" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await gateway.execute(input).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(GatewayError);
        if (!(error instanceof GatewayError)) {
            throw error;
        }
        expect(error.code).toBe("NavigationMenus/Menu/Stale");
        expect(error.message).toBe("Menu is stale.");
        expect(error.data).toEqual({ cause: "saved-elsewhere" });
    });
});
