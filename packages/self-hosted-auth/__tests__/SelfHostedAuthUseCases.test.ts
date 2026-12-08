import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SelfHostedAuthGatewayFeature } from "~/admin/gateways/SelfHostedAuthGateway.js";
import { SelfHostedAuthUseCasesFeature } from "~/admin/features/feature.js";
import { SignInUseCase } from "~/admin/features/signIn/abstractions.js";
import { RequestResetCodeUseCase } from "~/admin/features/requestResetCode/abstractions.js";
import { ResetPasswordUseCase } from "~/admin/features/resetPassword/abstractions.js";
import { InvalidCredentialsError } from "~/admin/domain/errors.js";

/**
 * The use cases with the real gateway, and only `fetch` stubbed: what the API answers is what the
 * use case's `Result` carries.
 */

afterEach(() => {
    vi.unstubAllGlobals();
});

const answer = (body: unknown) => {
    vi.stubGlobal(
        "fetch",
        vi.fn(async () => ({ json: async () => body }))
    );
};

const setup = () => {
    const container = new Container();
    SelfHostedAuthGatewayFeature.register(container, { graphqlUrl: "https://api.test/graphql" });
    SelfHostedAuthUseCasesFeature.register(container);

    return {
        signIn: container.resolve(SignInUseCase),
        requestResetCode: container.resolve(RequestResetCodeUseCase),
        resetPassword: container.resolve(ResetPasswordUseCase)
    };
};

const credentials = { email: "admin@example.com", password: "long-enough-password" };

describe("Self-hosted auth use cases", () => {
    it("signs in with the token the API issued", async () => {
        answer({ data: { selfHostedAuthLogin: { data: { token: "a-jwt", expiresIn: 3600 } } } });

        const result = await setup().signIn.execute(credentials);

        expect(result.isOk()).toBe(true);
        expect(result.value.token).toBe("a-jwt");
    });

    it("fails with the API's code and message when the credentials are refused", async () => {
        answer({
            data: {
                selfHostedAuthLogin: {
                    data: null,
                    error: {
                        code: "SelfHostedAuth/Credentials/Invalid",
                        message: "Invalid credentials."
                    }
                }
            }
        });

        const result = await setup().signIn.execute(credentials);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("SelfHostedAuth/Credentials/Invalid")).toBe(true);
        expect(result.error.message).toBe("Invalid credentials.");
    });

    it("fails with invalid credentials when the API answers with no token", async () => {
        answer({ data: { selfHostedAuthLogin: { data: null, error: null } } });

        const result = await setup().signIn.execute(credentials);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(InvalidCredentialsError);
        expect(result.error.message).toBe("Invalid email or password.");
    });

    it("fails with the first GraphQL error's message and code", async () => {
        answer({
            errors: [{ message: "Cannot query field.", extensions: { code: "GRAPHQL_VALIDATION" } }]
        });

        const result = await setup().signIn.execute(credentials);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("GRAPHQL_VALIDATION");
        expect(result.error.message).toBe("Cannot query field.");
    });

    it("fails with the default code when the request never gets an answer", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => {
                throw new TypeError("Failed to fetch");
            })
        );

        const result = await setup().requestResetCode.execute({ email: credentials.email });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Failed to fetch");
    });

    it("recognizes an installation without mail by its code", async () => {
        answer({
            data: {
                selfHostedAuthRequestPasswordReset: {
                    data: null,
                    error: {
                        code: "SelfHostedAuth/PasswordReset/MailerNotConfigured",
                        message: "Cannot send email."
                    }
                }
            }
        });

        const result = await setup().requestResetCode.execute({ email: credentials.email });

        expect(result.isFail()).toBe(true);
        expect(result.error.is("SelfHostedAuth/PasswordReset/MailerNotConfigured")).toBe(true);
    });

    it("fails with the API's error when the reset code is refused", async () => {
        answer({
            data: {
                selfHostedAuthResetPassword: {
                    data: null,
                    error: {
                        code: "SelfHostedAuth/PasswordReset/InvalidCode",
                        message: "The password reset code is invalid or has expired."
                    }
                }
            }
        });

        const result = await setup().resetPassword.execute({
            email: credentials.email,
            code: "000000",
            password: credentials.password
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.is("SelfHostedAuth/PasswordReset/InvalidCode")).toBe(true);
    });

    it("resets the password", async () => {
        answer({ data: { selfHostedAuthResetPassword: { data: true, error: null } } });

        const result = await setup().resetPassword.execute({
            email: credentials.email,
            code: "424242",
            password: credentials.password
        });

        expect(result.isOk()).toBe(true);
    });
});
