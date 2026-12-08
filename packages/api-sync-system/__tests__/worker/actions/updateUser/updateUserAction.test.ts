import { createUpdateUserAction } from "~/worker/actions/updateUser/updateUserAction.js";
import type { AdminUpdateUserAttributesCommandInput } from "@webiny/aws-sdk/client-cognito-identity-provider/index.js";
import { AdminGetUserCommand } from "@webiny/aws-sdk/client-cognito-identity-provider/index.js";
import { type AdminGetUserCommandInput } from "@webiny/aws-sdk/client-cognito-identity-provider/index.js";
import { AdminUpdateUserAttributesCommand } from "@webiny/aws-sdk/client-cognito-identity-provider/index.js";
import { CognitoIdentityProviderClient } from "@webiny/aws-sdk/client-cognito-identity-provider/index.js";
import { createCognitoIdentityProviderClient } from "@webiny/aws-sdk/client-cognito-identity-provider/index.js";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";

describe("updateUserAction", () => {
    beforeEach(() => {
        process.env.DEBUG = "true";
    });

    it("should fail to parse invalid input data", () => {
        console.log = vi.fn();

        const action = createUpdateUserAction({
            createCognitoProvider: createCognitoIdentityProviderClient
        });

        const result = action.parse({
            unknownData: true
        });

        expect(result).toBeUndefined();
        expect(console.log).toHaveBeenCalledWith({
            message: "Validation failed.",
            code: "VALIDATION_FAILED_INVALID_FIELDS",
            data: {
                invalidFields: {
                    action: {
                        code: "invalid_value",
                        data: {
                            path: ["action"]
                        },
                        message: 'Invalid input: expected "updateUser"'
                    },
                    source: {
                        code: "invalid_type",
                        data: {
                            path: ["source"]
                        },
                        message: "Invalid input: expected object, received undefined"
                    },
                    target: {
                        code: "invalid_type",
                        data: {
                            path: ["target"]
                        },
                        message: "Invalid input: expected object, received undefined"
                    },
                    username: {
                        code: "invalid_type",
                        data: {
                            path: ["username"]
                        },
                        message: "Invalid input: expected string, received undefined"
                    }
                }
            },
            stack: expect.any(String)
        });
    });

    it("should parse valid input data", () => {
        const action = createUpdateUserAction({
            createCognitoProvider: createCognitoIdentityProviderClient
        });

        const result = action.parse({
            username: "testUser",
            action: "updateUser",
            source: {
                userPoolId: "sourceUserPool",
                region: "us-east-1"
            },
            target: {
                userPoolId: "targetUserPool",
                region: "us-east-1"
            }
        });
        expect(result).toEqual({
            username: "testUser",
            action: "updateUser",
            source: {
                userPoolId: "sourceUserPool",
                region: "us-east-1"
            },
            target: {
                userPoolId: "targetUserPool",
                region: "us-east-1"
            }
        });
    });

    it("should update user", async () => {
        const mockedClient = mockClient(CognitoIdentityProviderClient);
        mockedClient.on(AdminGetUserCommand).callsFake((input: AdminGetUserCommandInput) => {
            return {
                $metadata: {
                    httpStatusCode: 200
                },
                UserAttributes: [
                    {
                        someAttribute: "someValue"
                    }
                ],
                Username: input.Username
            };
        });
        const send = vi.fn();
        mockedClient
            .on(AdminUpdateUserAttributesCommand)
            .callsFake((input: AdminUpdateUserAttributesCommandInput) => {
                send(input);
                return {
                    $metadata: {
                        httpStatusCode: 200
                    },
                    User: {
                        Username: input.Username,
                        UserPoolId: input.UserPoolId,
                        Attributes: input.UserAttributes || []
                    }
                };
            });

        const action = createUpdateUserAction({
            createCognitoProvider: createCognitoIdentityProviderClient
        });

        const result = await action.handle({
            data: {
                username: "testUser",
                action: "updateUser",
                source: {
                    userPoolId: "sourceUserPool",
                    region: "us-east-1"
                },
                target: {
                    userPoolId: "targetUserPool",
                    region: "us-east-1"
                }
            }
        });

        expect(result).toEqual(undefined);
        expect(send).toHaveBeenCalledWith({
            UserPoolId: "targetUserPool",
            Username: "testUser",
            UserAttributes: [
                {
                    someAttribute: "someValue"
                }
            ]
        });
    });

    it("should throw an error if source user does not exist", async () => {
        const mockedClient = mockClient(CognitoIdentityProviderClient);
        mockedClient.on(AdminGetUserCommand).callsFake(() => {
            return null;
        });

        const action = createUpdateUserAction({
            createCognitoProvider: createCognitoIdentityProviderClient
        });

        try {
            const result = await action.handle({
                data: {
                    username: "testUser",
                    action: "updateUser",
                    source: {
                        userPoolId: "sourceUserPool",
                        region: "us-east-1"
                    },
                    target: {
                        userPoolId: "targetUserPool",
                        region: "us-east-1"
                    }
                }
            });
            expect(result).toEqual("SHOULD NOT REACH HERE");
        } catch (ex) {
            expect(ex.message).toBe('Source user "testUser" not found in pool "sourceUserPool".');
        }
    });

    it("should throw an error if target user does not exist", async () => {
        const mockedClient = mockClient(CognitoIdentityProviderClient);
        mockedClient.on(AdminGetUserCommand).callsFake((input: AdminGetUserCommandInput) => {
            if (input.UserPoolId === "sourceUserPool") {
                return {
                    $metadata: {
                        httpStatusCode: 200
                    },
                    UserAttributes: [],
                    Username: input.Username
                };
            }
            return null;
        });

        const action = createUpdateUserAction({
            createCognitoProvider: createCognitoIdentityProviderClient
        });

        try {
            const result = await action.handle({
                data: {
                    username: "testUser",
                    action: "updateUser",
                    source: {
                        userPoolId: "sourceUserPool",
                        region: "us-east-1"
                    },
                    target: {
                        userPoolId: "targetUserPool",
                        region: "us-east-1"
                    }
                }
            });
            expect(result).toEqual("SHOULD NOT REACH HERE");
        } catch (ex) {
            expect(ex.message).toBe(
                'Target user "testUser" does not exist in pool "targetUserPool".'
            );
        }
    });
});
