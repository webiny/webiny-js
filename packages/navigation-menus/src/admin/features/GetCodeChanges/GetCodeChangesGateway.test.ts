import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";
import { GetCodeChangesGateway as GatewayAbstraction } from "./abstractions/index.js";
import { GetCodeChangesGateway } from "./GetCodeChangesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createGateway = (execute: IFakeClient["execute"]): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute });
    container.register(GetCodeChangesGateway);
    return container.resolve(GatewayAbstraction);
};

const changes: CodeChanges = {
    builtMenus: 4,
    outdatedMenus: 2,
    changes: [{ part: "Node types", names: ["link"] }],
    truncated: false
};

describe("GetCodeChangesGateway", () => {
    it("sends getCodeChanges and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { getCodeChanges: { data: changes, error: null } }
        });
        const gateway = createGateway(execute);

        await expect(gateway.execute()).resolves.toEqual(changes);

        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute.mock.calls[0][0].query).toContain("getCodeChanges");
    });

    it("throws a GatewayError with the API code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                getCodeChanges: {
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
