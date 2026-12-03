import { makeAutoObservable } from "mobx";
import { LogInUseCase } from "@webiny/app-admin/features/security/LogIn/index.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/index.js";
import { SelfHostedAuthGateway } from "~/admin/gateways/SelfHostedAuthGateway.js";
import { SelfHostedAuthPresenter as PresenterAbstraction } from "./abstractions.js";
import type { AuthMessage } from "./abstractions.js";
import type { AuthScreen } from "./abstractions.js";
import type { SelfHostedAuthInitParams } from "./abstractions.js";

export const SELF_HOSTED_AUTH_TOKEN_KEY = "webiny_self_hosted_auth_token";

const readToken = (): string | null => {
    try {
        return window.localStorage.getItem(SELF_HOSTED_AUTH_TOKEN_KEY);
    } catch {
        return null;
    }
};

const writeToken = (token: string) => {
    try {
        window.localStorage.setItem(SELF_HOSTED_AUTH_TOKEN_KEY, token);
    } catch {
        // A browser refusing storage is not something the user can act on here.
    }
};

const clearToken = () => {
    try {
        window.localStorage.removeItem(SELF_HOSTED_AUTH_TOKEN_KEY);
    } catch {
        // Same.
    }
};

class SelfHostedAuthPresenterImpl implements PresenterAbstraction.Interface {
    private passwordResetEnabled = true;
    private initialized = false;

    private screen: AuthScreen = "signIn";
    private message: AuthMessage | null = null;
    private formLoading = false;
    private signingIn = false;
    private checkingSession = true;

    /** Remembered from the request screen, so the next two screens know which address to act on. */
    private resetEmail = "";

    constructor(
        private identity: IdentityContext.Interface,
        private logInUseCase: LogInUseCase.Interface,
        private gateway: SelfHostedAuthGateway.Interface
    ) {
        makeAutoObservable(this);
    }

    get vm() {
        const identity = this.identity.getIdentity();

        return {
            screen: this.screen,
            isAuthenticated: identity.isAuthenticated,
            checkingSession: this.checkingSession,
            isSigningIn: this.signingIn,
            signIn: {
                isLoading: this.formLoading,
                message: this.screen === "signIn" ? this.message : null,
                passwordResetEnabled: this.passwordResetEnabled
            },
            requestResetCode: {
                isLoading: this.formLoading,
                message: this.screen === "requestResetCode" ? this.message : null
            },
            resetCodeSent: {
                isLoading: this.formLoading,
                message: this.screen === "resetCodeSent" ? this.message : null,
                email: this.resetEmail
            },
            setNewPassword: {
                isLoading: this.formLoading,
                message: this.screen === "setNewPassword" ? this.message : null
            }
        };
    }

    init(params: SelfHostedAuthInitParams): void {
        // The view calls this from an effect, which runs again on a hot reload. Restoring the
        // session twice would re-enter the login pipeline underneath an authenticated app.
        if (this.initialized) {
            return;
        }

        this.initialized = true;
        this.passwordResetEnabled = params.passwordResetEnabled;

        void this.restoreSession();
    }

    showSignIn(): void {
        this.screen = "signIn";
        this.message = null;
    }

    showRequestResetCode(): void {
        this.screen = "requestResetCode";
        this.message = null;
    }

    showSetNewPassword(): void {
        this.screen = "setNewPassword";
        this.message = null;
    }

    async signIn(email: string, password: string): Promise<void> {
        this.message = null;
        this.signingIn = true;

        try {
            const result = await this.gateway.signIn({ email, password });

            if (result.error || !result.data?.token) {
                this.fail("Sign in failed", result.error?.message ?? "Invalid email or password.");
                return;
            }

            writeToken(result.data.token);
            const session = await this.establishSession();
            if (session.isFail()) {
                this.fail("Sign in failed", session.error.message);
            }
        } catch (err) {
            this.fail("Sign in failed", toMessage(err, "Unable to sign in. Please try again."));
        } finally {
            this.signingIn = false;
        }
    }

    async requestResetCode(email: string): Promise<void> {
        this.resetEmail = email;
        await this.sendResetRequest();

        // Only a code that actually went out moves the user on. A refusal keeps them on the form
        // they can act from, with the reason next to the field they would change.
        if (this.message?.type === "success") {
            this.screen = "resetCodeSent";
        }
    }

    async resendResetCode(): Promise<void> {
        await this.sendResetRequest();
    }

    async resetPassword(code: string, password: string): Promise<void> {
        this.message = null;
        this.formLoading = true;

        try {
            const result = await this.gateway.resetPassword({
                email: this.resetEmail,
                code,
                password
            });

            if (result.error) {
                this.fail("Could not reset your password", result.error.message);
                return;
            }

            this.screen = "signIn";
            this.message = {
                title: "Password updated",
                text: "Your password has been changed. Sign in with your new password.",
                type: "success"
            };
        } catch (err) {
            this.fail(
                "Could not reset your password",
                toMessage(err, "Unable to reset your password. Please try again.")
            );
        } finally {
            this.formLoading = false;
        }
    }

    /**
     * Shared by the first request and the resend, so both report the same way. The success message
     * is deliberately the same whether or not the address has an account: the API answers
     * identically on purpose, and a screen that said "no such user" would give away what the API
     * refuses to.
     */
    private async sendResetRequest(): Promise<void> {
        this.message = null;
        this.formLoading = true;

        try {
            const result = await this.gateway.requestResetCode({ email: this.resetEmail });

            // Mail that is not configured is the installation's problem rather than the user's,
            // and the message names the CLI command that still works, so it reads as guidance
            // rather than a failure.
            if (result.error?.code === "MAILER_NOT_CONFIGURED") {
                this.message = {
                    title: "Password reset is not available",
                    text: result.error.message,
                    type: "warning"
                };
                return;
            }

            if (result.error) {
                this.fail("Could not send a code", result.error.message);
                return;
            }

            this.message = {
                title: "Check your email",
                text: `If an account exists for ${this.resetEmail}, a reset code is on its way.`,
                type: "success"
            };
        } catch (err) {
            this.fail("Could not send a code", toMessage(err, "Unable to send a code right now."));
        } finally {
            this.formLoading = false;
        }
    }

    private async restoreSession(): Promise<void> {
        if (!readToken()) {
            this.checkingSession = false;
            return;
        }

        const session = await this.establishSession();
        if (session.isFail()) {
            clearToken();
        }
        this.checkingSession = false;
    }

    /** Hands app-admin a provider that reads the stored JWT, plus a logout that clears it. */
    private establishSession(): LogInUseCase.Return {
        return this.logInUseCase.execute({
            idTokenProvider: async () => readToken() ?? undefined,
            logoutCallback: async () => {
                clearToken();
            }
        });
    }

    private fail(title: string, text: string): void {
        this.message = { title, text, type: "danger" };
    }
}

const toMessage = (err: unknown, fallback: string): string => {
    return err instanceof Error ? err.message : fallback;
};

export const SelfHostedAuthPresenter = PresenterAbstraction.createImplementation({
    implementation: SelfHostedAuthPresenterImpl,
    dependencies: [IdentityContext, LogInUseCase, SelfHostedAuthGateway]
});
