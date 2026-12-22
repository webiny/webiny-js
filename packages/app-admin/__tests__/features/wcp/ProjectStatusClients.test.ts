import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { GraphQLClient } from "@webiny/app/features/graphqlClient/index.js";
import { ApiStreamClient } from "@webiny/app/features/apiStreamClient/index.js";
import { ApiStreamRequestError } from "@webiny/app/features/apiStreamClient/index.js";
import { ProjectStatusFeature } from "~/features/wcp/projectStatus/feature.js";

const shutDownBody = {
    message: "This project has been shut down.",
    code: "Wcp/ProjectStatus/ShutDown",
    data: { state: "shutDown", message: { type: "red", text: "Your plan has ended." } }
};

class FailingGraphQLClient implements GraphQLClient.Interface {
    constructor(private error: unknown) {}

    async execute<TResult>(): Promise<TResult> {
        throw this.error;
    }
}

class FailingApiStreamClient implements ApiStreamClient.Interface {
    constructor(private error: unknown) {}

    async execute(): Promise<ApiStreamClient.Response> {
        throw this.error;
    }
}

const setup = (error: unknown) => {
    const container = new Container();
    container.registerInstance(GraphQLClient, new FailingGraphQLClient(error));
    container.registerInstance(ApiStreamClient, new FailingApiStreamClient(error));
    ProjectStatusFeature.register(container);

    return {
        client: container.resolve(GraphQLClient),
        streamClient: container.resolve(ApiStreamClient),
        repository: ProjectStatusFeature.resolve(container).repository
    };
};

const request = { endpoint: "https://api.test/graphql", query: "query { a }" };

describe("ProjectStatusFeature clients", () => {
    it("saves the status a GraphQL request was refused with, and rethrows", async () => {
        const { client, repository } = setup(shutDownBody);

        await expect(client.execute(request)).rejects.toBe(shutDownBody);

        expect(repository.getRefusal()?.toDto()).toEqual(shutDownBody.data);
    });

    it("saves a login blocked refusal", async () => {
        const { client, repository } = setup({
            message: "Logging in to this project has been blocked.",
            code: "Wcp/ProjectStatus/LoginBlocked",
            data: { state: "loginBlocked", message: null }
        });

        await expect(client.execute(request)).rejects.toBeDefined();

        expect(repository.getRefusal()?.isLoginBlocked()).toBe(true);
    });

    it("saves nothing for any other error", async () => {
        const { client, repository } = setup({
            message: "Token expired.",
            code: "Security/Authentication/TokenExpired"
        });

        await expect(client.execute(request)).rejects.toBeDefined();

        expect(repository.getRefusal()).toBeNull();
    });

    it("saves the status a stream request was refused with", async () => {
        const error = new ApiStreamRequestError(
            shutDownBody.message,
            503,
            shutDownBody.code,
            shutDownBody.data
        );
        const { streamClient, repository } = setup(error);

        await expect(streamClient.execute({ path: "/stream/test" })).rejects.toBe(error);

        expect(repository.getRefusal()?.isShutDown()).toBe(true);
        expect(repository.getRefusal()?.message?.text).toBe("Your plan has ended.");
    });
});
