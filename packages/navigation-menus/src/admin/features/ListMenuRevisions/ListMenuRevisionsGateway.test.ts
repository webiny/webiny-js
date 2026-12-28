import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { ListMenuRevisionsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { ListMenuRevisionsGateway } from "./ListMenuRevisionsGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(ListMenuRevisionsGateway);
    return container.resolve(GatewayAbstraction);
};

const revisions: MenuRevisionItem[] = [
    {
        id: "menu-1#0002",
        version: 2,
        status: "published",
        savedOn: "2026-01-02T00:00:00.000Z",
        savedBy: { id: "u1", displayName: "Ada", type: "admin" },
        bySync: true
    },
    {
        id: "menu-1#0001",
        version: 1,
        status: "draft",
        savedOn: "2026-01-01T00:00:00.000Z",
        savedBy: null,
        bySync: false
    }
];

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

describe("ListMenuRevisionsGateway", () => {
    it("sends listMenuRevisions with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { listMenuRevisions: { data: revisions, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1")).resolves.toEqual(revisions);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("listMenuRevisions(menuId: $menuId)");
        expect(params.variables).toEqual({ menuId: "menu-1" });
    });

    it("selects the revision fields and no locked", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { listMenuRevisions: { data: revisions, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await gateway.execute("menu-1");

        const query = execute.mock.calls[0][0].query as string;
        expect(query).toContain("savedBy {");
        expect(query).toContain("savedOn");
        expect(query).not.toContain("locked");
        expect(query).toContain("bySync");
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                listMenuRevisions: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotFound",
                        message: "Refused.",
                        data: { menuId: "menu-1" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/NotFound");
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
