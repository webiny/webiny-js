import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { DescribeNodeTypeGateway as GatewayAbstraction } from "./abstractions/index.js";
import { DescribeNodeTypeGateway } from "./DescribeNodeTypeGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(DescribeNodeTypeGateway);
    return container.resolve(GatewayAbstraction);
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("cmsEntryList", { modelId: "article" });
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("DescribeNodeTypeGateway", () => {
    it("sends describeNodeType with the exact variables and returns the data", async () => {
        const description = { fields: [], maxLimit: 100 };
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { describeNodeType: { data: description, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("cmsEntryList", { modelId: "article" })).resolves.toEqual(
            description
        );

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("describeNodeType(type: $type, input: $input)");
        expect(params.variables).toEqual({ type: "cmsEntryList", input: { modelId: "article" } });
    });

    it("sends a null input when none is given", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { describeNodeType: { data: { models: [] }, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("cmsModel")).resolves.toEqual({ models: [] });

        expect(execute.mock.calls[0][0].variables).toEqual({ type: "cmsModel", input: null });
    });

    it("keeps the app's error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                describeNodeType: {
                    data: null,
                    error: {
                        code: "NavigationMenusCms/Model/NotFound",
                        message: "Model not found.",
                        data: { modelId: "article" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenusCms/Model/NotFound");
        expect(error.data).toEqual({ modelId: "article" });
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
