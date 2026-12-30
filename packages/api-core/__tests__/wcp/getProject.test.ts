import { describe, expect, it } from "vitest";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { useGqlHandler } from "../useGqlHandler";

const GET_WCP_PROJECT = /* GraphQL */ `
    query GetWcpProject {
        wcp {
            getProject {
                data {
                    package {
                        features {
                            abTesting {
                                enabled
                            }
                            collaboration {
                                enabled
                                options
                            }
                        }
                    }
                    environment {
                        id
                    }
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const GET_WCP_PROJECT_STATUS = /* GraphQL */ `
    query GetWcpProjectStatus {
        wcp {
            getProject {
                data {
                    status {
                        message {
                            type
                            text
                        }
                    }
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

describe("wcp.getProject", () => {
    it("should return the project status message from the license", async () => {
        const wcpLicense = createTestWcpLicense();
        wcpLicense.package.features.status = {
            enabled: true,
            options: { message: { type: "yellow", text: "Renew soon." } }
        };
        const { invoke } = useGqlHandler({ wcpLicense });

        const [response] = await invoke({ body: { query: GET_WCP_PROJECT_STATUS } });

        expect(response.data.wcp.getProject).toEqual({
            data: { status: { message: { type: "yellow", text: "Renew soon." } } },
            error: null
        });
    });

    it("should return no status message when the license has none", async () => {
        const { invoke } = useGqlHandler({ wcpLicense: createTestWcpLicense() });

        const [response] = await invoke({ body: { query: GET_WCP_PROJECT_STATUS } });

        expect(response.data.wcp.getProject).toEqual({
            data: { status: { message: null } },
            error: null
        });
    });

    it("should return the abTesting and collaboration features from the license", async () => {
        const wcpLicense = createTestWcpLicense();
        wcpLicense.package.features.abTesting = { enabled: true };
        wcpLicense.package.features.collaboration = {
            enabled: true,
            options: { comments: true, activityLog: false }
        };

        const { invoke } = useGqlHandler({ wcpLicense });

        const [response] = await invoke({ body: { query: GET_WCP_PROJECT } });

        expect(response).toEqual({
            data: {
                wcp: {
                    getProject: {
                        data: {
                            package: {
                                features: {
                                    abTesting: { enabled: true },
                                    collaboration: {
                                        enabled: true,
                                        options: { comments: true, activityLog: false }
                                    }
                                }
                            },
                            environment: null
                        },
                        error: null
                    }
                }
            }
        });
    });

    it("should mark the package field as deprecated", async () => {
        const { invoke } = useGqlHandler({ wcpLicense: createTestWcpLicense() });
        const query = /* GraphQL */ `
            {
                __type(name: "WcpProject") {
                    fields(includeDeprecated: true) {
                        name
                        isDeprecated
                    }
                }
            }
        `;

        const [response] = await invoke({ body: { query } });

        const fields: { name: string; isDeprecated: boolean }[] = response.data.__type.fields;
        const deprecated = fields.filter(field => field.isDeprecated).map(field => field.name);
        expect(deprecated).toEqual(["package"]);
    });
});
