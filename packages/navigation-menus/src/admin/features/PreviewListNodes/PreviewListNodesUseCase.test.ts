import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { PreviewListNodesFeature } from "./feature.js";

const nodes: EditorNode[] = [{ id: "n1", type: "list", data: {}, extensions: {}, children: [] }];

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    PreviewListNodesFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return PreviewListNodesFeature.resolve(container).useCase.execute("menu-1", nodes);
};

describe("PreviewListNodesUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const container = withResponse(() => ({
            navigationMenus: {
                previewListNodes: {
                    data: [
                        { nodeId: "n1", nodes: [], totalCount: 0, queryError: null, issues: [] }
                    ],
                    error: null
                }
            }
        }));

        const result = await execute(container);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([
            { nodeId: "n1", nodes: [], totalCount: 0, queryError: null, issues: [] }
        ]);
    });

    it("fails with the API's code and keeps its data", async () => {
        const data = {
            issues: [
                {
                    path: "tree.0.data.title",
                    nodeId: "n1",
                    code: "titleRequired",
                    message: "Title is required."
                }
            ]
        };
        const container = withResponse(() => ({
            navigationMenus: {
                previewListNodes: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/ValidationError",
                        message: "The API refused.",
                        data
                    }
                }
            }
        }));

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        const reason = error instanceof DomainError ? error.reason : undefined;
        expect(reason).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("The API refused.");
        expect(error.is("NavigationMenus/Menu/ValidationError")).toBe(true);
        expect(error.data).toEqual(data);
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network down");
    });
});
