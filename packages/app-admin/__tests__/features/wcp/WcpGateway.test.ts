import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WcpGateway as GatewayAbstraction } from "~/features/wcp/abstractions.js";
import { WcpGateway } from "~/features/wcp/WcpGateway.js";

class StubClient implements MainGraphQLClient.Interface {
    public queries: string[] = [];

    constructor(private response: unknown) {}

    async execute<TResult>(params: MainGraphQLClient.Request): Promise<TResult> {
        const query = String(params.query);
        this.queries.push(query);
        return this.response as TResult;
    }
}

const setup = (response: unknown) => {
    const client = new StubClient(response);
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(WcpGateway).inSingletonScope();

    return { client, gateway: container.resolve(GatewayAbstraction) };
};

describe("WcpGateway", () => {
    it("asks for the status feature and returns the license and the environment apart", async () => {
        const status = {
            enabled: true,
            options: { message: { type: "yellow", text: "Renew soon." } }
        };
        const license = { orgId: "org", projectId: "project", package: { features: { status } } };
        const environment = { id: "dev#atfnvduid5" };
        const data = { ...license, environment };
        const { client, gateway } = setup({ wcp: { getProject: { data, error: null } } });

        const result = await gateway.fetchProject();

        expect(result).toEqual({ license, environment });
        expect(client.queries[0]).toMatch(/status\s*{\s*enabled\s*options\s*}/);
        expect(client.queries[0]).toMatch(/environment\s*{\s*id\s*}/);
    });

    it("throws the API's error as a GatewayError", async () => {
        const error = { code: "Wcp/Project/NotFound", message: "No project.", data: null };
        const { gateway } = setup({ wcp: { getProject: { data: null, error } } });

        const promise = gateway.fetchProject();

        await expect(promise).rejects.toBeInstanceOf(GatewayError);
        await expect(promise).rejects.toMatchObject({ code: "Wcp/Project/NotFound" });
    });
});
