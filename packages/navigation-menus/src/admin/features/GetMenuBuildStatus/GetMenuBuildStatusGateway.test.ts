import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import { GetMenuBuildStatusGateway as GatewayAbstraction } from "./abstractions/index.js";
import { GetMenuBuildStatusGateway } from "./GetMenuBuildStatusGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(GetMenuBuildStatusGateway);
    return container.resolve(GatewayAbstraction);
};

const status: MenuBuildStatus = {
    building: false,
    outdated: true,
    stopReason: "interrupted",
    slugConflict: false,
    languages: [
        { menuId: "menu-1", language: "en", builtAt: "2026-01-01T00:00:00.000Z", error: null },
        {
            menuId: "menu-2",
            language: "de",
            builtAt: null,
            error: { message: "Failed.", at: "2026-01-01T00:00:00.000Z" }
        }
    ],
    nodeIssues: {
        n1: [
            { code: "missingTarget", reason: "gone" },
            { code: "emptyList", count: 0 }
        ]
    },
    targetTitles: {}
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("menu-1");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("GetMenuBuildStatusGateway", () => {
    it("sends getMenuBuildStatus with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { getMenuBuildStatus: { data: status, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1")).resolves.toEqual(status);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("getMenuBuildStatus(menuId: $menuId)");
        expect(params.variables).toEqual({ menuId: "menu-1" });
    });

    it("keeps menuId and language per language entry and selects outdated and stopReason", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { getMenuBuildStatus: { data: status, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await gateway.execute("menu-1");

        const query = execute.mock.calls[0][0].query as string;
        expect(query).toContain("outdated");
        expect(query).toContain("stopReason");
        expect(query).toContain("languages {");
        expect(query).toContain("nodeIssues");
        expect(query).not.toContain("codeChanges");
    });

    it("passes nodeIssues through as a record", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { getMenuBuildStatus: { data: status, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        const result = await gateway.execute("menu-1");

        expect(result?.outdated).toBe(true);
        expect(result?.stopReason).toBe("interrupted");
        expect(result?.languages.map(l => [l.menuId, l.language])).toEqual([
            ["menu-1", "en"],
            ["menu-2", "de"]
        ]);
        expect(result?.nodeIssues).toEqual(status.nodeIssues);
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                getMenuBuildStatus: {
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
