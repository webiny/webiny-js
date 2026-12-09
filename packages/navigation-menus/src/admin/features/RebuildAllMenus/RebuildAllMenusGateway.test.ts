import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RebuildAllMenusGateway as GatewayAbstraction } from "./abstractions.js";
import { RebuildAllMenusGateway } from "./RebuildAllMenusGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createGateway = (execute: ReturnType<typeof vi.fn>): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute } as IFakeClient);
    container.register(RebuildAllMenusGateway);
    return container.resolve(GatewayAbstraction);
};

describe("RebuildAllMenusGateway", () => {
    it("sends rebuildAllMenus", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { rebuildAllMenus: { data: true, error: null } }
        });

        await expect(createGateway(execute).execute()).resolves.toBeUndefined();

        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute.mock.calls[0][0].query).toContain("rebuildAllMenus");
    });

    it("throws a GatewayError with the API code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                rebuildAllMenus: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotAuthorized",
                        message: "Not authorized!",
                        data: { a: 1 }
                    }
                }
            }
        });

        const error = await createGateway(execute)
            .execute()
            .catch(e => e as GatewayError);

        expect(error).toBeInstanceOf(GatewayError);
        expect((error as GatewayError).code).toBe("NavigationMenus/Menu/NotAuthorized");
        expect((error as GatewayError).data).toEqual({ a: 1 });
    });
});
