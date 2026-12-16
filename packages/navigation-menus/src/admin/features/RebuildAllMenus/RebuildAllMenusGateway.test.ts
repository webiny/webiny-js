import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { RebuildAllMenusGateway as GatewayAbstraction } from "./abstractions/index.js";
import { RebuildAllMenusGateway } from "./RebuildAllMenusGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createGateway = (execute: IFakeClient["execute"]): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute });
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
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(GatewayError);
        if (!(error instanceof GatewayError)) {
            throw error;
        }
        expect(error.code).toBe("NavigationMenus/Menu/NotAuthorized");
        expect(error.data).toEqual({ a: 1 });
    });
});
