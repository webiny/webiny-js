import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import { EntryGraphQLFields } from "../abstractions.js";
import { GetEntryFeature } from "../getEntry/feature.js";
import { GetEntryGateway } from "../getEntry/abstractions.js";
import { GetEntryGraphQLFieldSelection } from "../getEntry/abstractions.js";
import { GetLatestSingletonEntryGateway as GatewayAbstraction } from "./getLatest/gatewayAbstractions.js";
import { GetLatestSingletonEntryGateway } from "./getLatest/GetLatestSingletonEntryGateway.js";
import { GetLatestSingletonEntryFeature } from "./getLatest/feature.js";
import { GetLatestSingletonEntryUseCase } from "./getLatest/abstractions.js";
import { GetEntryGatewaySingletonDecorator } from "./getRevision/GetEntryGatewaySingletonDecorator.js";
import { SingletonEditorFeature } from "./feature.js";

const ENTRY = { id: "entry-1#0001", entryId: "entry-1", values: {} } as unknown as CmsContentEntry;

const singletonModel = {
    modelId: "settings",
    singularApiName: "Settings",
    tags: ["singleEntry"],
    fields: []
} as unknown as CmsModel;

const regularModel = {
    modelId: "page",
    singularApiName: "Page",
    tags: [],
    fields: []
} as unknown as CmsModel;

const ERROR = { message: "Boom", code: "BOOM", data: null };

describe("singleton editor gateways", () => {
    let container: Container;
    let client: { execute: Mock };

    beforeEach(() => {
        container = new Container();
        client = {
            execute: vi.fn().mockResolvedValue({ content: { data: ENTRY, error: null } })
        };
        container.registerInstance(
            CmsGraphQLClient,
            client as unknown as CmsGraphQLClient.Interface
        );
        container.registerInstance(EntryGraphQLFields, {
            getSystemFields: () => "id",
            getValuesBlock: () => ""
        } as unknown as EntryGraphQLFields.Interface);
    });

    describe("GetLatestSingletonEntryGateway", () => {
        beforeEach(() => {
            container.register(GetLatestSingletonEntryGateway);
        });

        it("should send getLatest without variables and return the entry", async () => {
            const gateway = container.resolve(GatewayAbstraction);

            const entry = await gateway.execute(singletonModel);

            const call = client.execute.mock.calls[0][0];
            expect(call.query).toContain("getSettingsLatest");
            expect(call.variables).toBeUndefined();
            expect(entry).toEqual(ENTRY);
        });

        it("should throw a GatewayError with the error response's code, message and data", async () => {
            client.execute.mockResolvedValue({
                content: { data: null, error: { ...ERROR, data: { field: "title" } } }
            });
            const gateway = container.resolve(GatewayAbstraction);

            const error = await gateway.execute(singletonModel).catch(e => e);

            expect(error).toBeInstanceOf(GatewayError);
            expect(error.message).toBe("Boom");
            expect(error.code).toBe("BOOM");
            expect(error.data).toEqual({ field: "title" });
        });
    });

    describe("GetEntryGatewaySingletonDecorator", () => {
        let decoratee: { execute: Mock };

        beforeEach(() => {
            decoratee = { execute: vi.fn().mockResolvedValue(ENTRY) };
            container.registerInstance(
                GetEntryGateway,
                decoratee as unknown as GetEntryGateway.Interface
            );
            container.registerDecorator(GetEntryGatewaySingletonDecorator);
        });

        it("should send getRevision with the revision for a singleton model", async () => {
            const gateway = container.resolve(GetEntryGateway);

            const entry = await gateway.execute({ model: singletonModel, id: ENTRY.id });

            const call = client.execute.mock.calls[0][0];
            expect(call.query).toContain("getSettingsRevision");
            expect(call.variables).toEqual({ revision: ENTRY.id });
            expect(decoratee.execute).not.toHaveBeenCalled();
            expect(entry).toEqual(ENTRY);
        });

        it("should send getLatest, not getRevision, for a bare entry id", async () => {
            const gateway = container.resolve(GetEntryGateway);

            const entry = await gateway.execute({ model: singletonModel, id: "entry-1" });

            const call = client.execute.mock.calls[0][0];
            expect(call.query).toContain("getSettingsLatest");
            expect(call.query).not.toContain("getSettingsRevision");
            expect(call.variables).toBeUndefined();
            expect(entry).toEqual(ENTRY);
        });

        it("should include registered field selections in the latest query too", async () => {
            container.registerInstance(GetEntryGraphQLFieldSelection, {
                getSelection: () => ["extraSelectionField"]
            });
            const gateway = container.resolve(GetEntryGateway);

            await gateway.execute({ model: singletonModel, id: "entry-1" });

            expect(client.execute.mock.calls[0][0].query).toContain("extraSelectionField");
        });

        it("should include registered field selections in the query", async () => {
            container.registerInstance(GetEntryGraphQLFieldSelection, {
                getSelection: () => ["extraSelectionField"]
            });
            const gateway = container.resolve(GetEntryGateway);

            await gateway.execute({ model: singletonModel, id: ENTRY.id });

            expect(client.execute.mock.calls[0][0].query).toContain("extraSelectionField");
        });

        it("should throw a GatewayError with the API's code when the response has an error", async () => {
            client.execute.mockResolvedValue({ content: { data: null, error: ERROR } });
            const gateway = container.resolve(GetEntryGateway);

            const error = await gateway
                .execute({ model: singletonModel, id: ENTRY.id })
                .catch(e => e);

            expect(error).toBeInstanceOf(GatewayError);
            expect(error.message).toBe("Boom");
            expect(error.code).toBe("BOOM");
        });

        it("should return null when the API answers with no entry and no error", async () => {
            client.execute.mockResolvedValue({ content: { data: null, error: null } });
            const gateway = container.resolve(GetEntryGateway);

            await expect(gateway.execute({ model: singletonModel, id: ENTRY.id })).resolves.toBe(
                null
            );
        });

        it("should delegate to the decorated gateway for a regular model", async () => {
            const gateway = container.resolve(GetEntryGateway);

            const entry = await gateway.execute({ model: regularModel, id: ENTRY.id });

            expect(client.execute).not.toHaveBeenCalled();
            expect(decoratee.execute).toHaveBeenCalledWith({ model: regularModel, id: ENTRY.id });
            expect(entry).toEqual(ENTRY);
        });
    });

    describe("SingletonEditorFeature", () => {
        it("should decorate GetEntryGateway", async () => {
            GetEntryFeature.register(container);
            SingletonEditorFeature.register(container);

            const gateway = container.resolve(GetEntryGateway);
            await gateway.execute({ model: singletonModel, id: ENTRY.id });

            expect(client.execute.mock.calls[0][0].query).toContain("getSettingsRevision");
        });

        it("should resolve the latest use case", async () => {
            GetLatestSingletonEntryFeature.register(container);

            const useCase = container.resolve(GetLatestSingletonEntryUseCase);
            const result = await useCase.execute(singletonModel);

            expect(result.isOk()).toBe(true);
        });

        it("should fail the latest use case with the API's error", async () => {
            client.execute.mockResolvedValue({ content: { data: null, error: ERROR } });
            GetLatestSingletonEntryFeature.register(container);

            const useCase = container.resolve(GetLatestSingletonEntryUseCase);
            const result = await useCase.execute(singletonModel);

            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(DomainError);
            expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
            expect(result.error.code).toBe("BOOM");
            expect(result.error.is("BOOM")).toBe(true);
        });

        it("should fail the latest use case with EntryNotFoundError when the API returns no entry", async () => {
            client.execute.mockResolvedValue({ content: { data: null, error: null } });
            GetLatestSingletonEntryFeature.register(container);

            const useCase = container.resolve(GetLatestSingletonEntryUseCase);
            const result = await useCase.execute(singletonModel);

            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(EntryNotFoundError);
            expect(result.error.is("Cms/Entry/NotFound")).toBe(true);
        });
    });
});
