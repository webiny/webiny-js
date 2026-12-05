import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { NavigationMenuGatewayError } from "~/admin/domain/NavigationMenuGatewayError.js";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";
import { ListMenuSummariesGateway as GatewayAbstraction } from "./abstractions.js";
import { ListMenuSummariesGateway } from "./ListMenuSummariesGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(ListMenuSummariesGateway);
    return container.resolve(GatewayAbstraction);
};

describe("ListMenuSummariesGateway", () => {
    it("sends the listMenuSummaries query and maps data", async () => {
        const data: MenuSummaryList = { items: [], truncated: false };
        const client = createFakeClient(
            vi.fn().mockResolvedValue({
                navigationMenus: { listMenuSummaries: { data, error: null } }
            })
        );

        const result = await createGateway(client).execute();

        expect(result).toEqual(data);
        expect(client.execute).toHaveBeenCalledTimes(1);
        const request = client.execute.mock.calls[0][0] as MainGraphQLClient.Request;
        expect(String(request.query)).toContain("listMenuSummaries");
        expect(String(request.query)).toContain("running");
    });

    it("throws NavigationMenuGatewayError carrying the envelope error", async () => {
        const client = createFakeClient(
            vi.fn().mockResolvedValue({
                navigationMenus: {
                    listMenuSummaries: {
                        data: null,
                        error: {
                            code: "NAVIGATION_MENU_NOT_AUTHORIZED",
                            message: "Not authorized.",
                            data: { reason: "x" }
                        }
                    }
                }
            })
        );

        const error = await createGateway(client)
            .execute()
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        const gatewayError = error as NavigationMenuGatewayError;
        expect(gatewayError.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
        expect(gatewayError.message).toBe("Not authorized.");
        expect(gatewayError.data).toEqual({ reason: "x" });
    });

    it("rethrows a transport error as NavigationMenuGatewayError", async () => {
        const client = createFakeClient(vi.fn().mockRejectedValue(new Error("Network down")));

        const error = await createGateway(client)
            .execute()
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(NavigationMenuGatewayError);
        const gatewayError = error as NavigationMenuGatewayError;
        expect(gatewayError.code).not.toBe("");
        expect(gatewayError.message).toBe("Network down");
    });
});
