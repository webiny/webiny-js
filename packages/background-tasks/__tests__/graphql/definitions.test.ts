import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler";
import { createMockTaskDefinitions } from "~tests/mocks/definition";

describe("graphql - definitions", () => {
    const handler = useGraphQLHandler({
        plugins: [...createMockTaskDefinitions()]
    });

    it("should list available task definitions", async () => {
        const result = await handler.listDefinitions();

        expect(result).toEqual({
            data: {
                backgroundTasks: {
                    listDefinitions: {
                        data: [
                            {
                                id: "testingRun",
                                title: "Test Step Function Permissions",
                                description: "A task to test the step function permissions."
                            },
                            {
                                id: "myCustomTaskNumber1",
                                title: "A custom task defined via method #1",
                                description: "This is a description of the task #1"
                            },
                            {
                                id: "myCustomTaskNumber2",
                                title: "A custom task defined via method #2",
                                description: "This is a description of the task #2"
                            },
                            {
                                id: "myCustomTaskNumber3",
                                title: "A custom task defined via method #3",
                                description: "This is a description of the task #3"
                            }
                        ],
                        error: null
                    }
                }
            }
        });
    });
});
