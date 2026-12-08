import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import { createContextHandler } from "./contextHandler";
import { SaveSettingsUseCase } from "@webiny/api-mailer";
import { MailerSettingsBeforeSaveEventHandler } from "@webiny/api-mailer";
import { MailerSettingsAfterSaveEventHandler } from "@webiny/api-mailer";
import { type MailerSettingsBeforeSavePayload } from "@webiny/api-mailer";
import { type MailerSettingsAfterSavePayload } from "@webiny/api-mailer";

/**
 * Invariant: no mailer save event may carry the password to its subscribers.
 * This test captures the actual event payloads delivered to handlers and
 * asserts the `password` property is absent. It is the mechanical guard
 * against a future refactor silently re-introducing the leak.
 */

const capturedBefore: MailerSettingsBeforeSavePayload[] = [];
const capturedAfter: MailerSettingsAfterSavePayload[] = [];

class BeforeCapture implements MailerSettingsBeforeSaveEventHandler.Interface {
    async handle(event: MailerSettingsBeforeSaveEventHandler.Event): Promise<void> {
        capturedBefore.push(event.payload);
    }
}

class AfterCapture implements MailerSettingsAfterSaveEventHandler.Interface {
    async handle(event: MailerSettingsAfterSaveEventHandler.Event): Promise<void> {
        capturedAfter.push(event.payload);
    }
}

const BeforeCaptureImpl = MailerSettingsBeforeSaveEventHandler.createImplementation({
    implementation: BeforeCapture,
    dependencies: []
});

const AfterCaptureImpl = MailerSettingsAfterSaveEventHandler.createImplementation({
    implementation: AfterCapture,
    dependencies: []
});

const registerCapturePlugin = (container: Container) => {
    container.register(BeforeCaptureImpl);
    container.register(AfterCaptureImpl);
};

const input = {
    host: "dummy.webiny",
    user: "user",
    password: "super-secret-plaintext-password",
    from: "from@dummy.webiny",
    replyTo: "reply@dummy.webiny"
};

describe("Save settings events — password stripping invariant", () => {
    beforeEach(() => {
        capturedBefore.length = 0;
        capturedAfter.length = 0;
    });

    it("MailerSettingsBeforeSaveEvent payload never contains the password", async () => {
        const { handle } = createContextHandler({ plugins: [registerCapturePlugin] });
        const context = await handle();

        const saveSettings = context.container.resolve(SaveSettingsUseCase);
        const result = await saveSettings.execute("Mailer/SmtpTransport", input);

        expect(result.isOk()).toBe(true);
        expect(capturedBefore).toHaveLength(1);

        const { input: eventInput } = capturedBefore[0];
        expect(Object.prototype.hasOwnProperty.call(eventInput, "password")).toBe(false);
        // Sanity: non-sensitive fields are still delivered.
        expect(eventInput.host).toBe(input.host);
        expect(eventInput.user).toBe(input.user);
        expect(eventInput.from).toBe(input.from);
    });

    it("MailerSettingsAfterSaveEvent payload never contains the password", async () => {
        const { handle } = createContextHandler({ plugins: [registerCapturePlugin] });
        const context = await handle();

        const saveSettings = context.container.resolve(SaveSettingsUseCase);
        const result = await saveSettings.execute("Mailer/SmtpTransport", input);

        expect(result.isOk()).toBe(true);
        expect(capturedAfter).toHaveLength(1);

        const { settings: eventSettings } = capturedAfter[0];
        expect(Object.prototype.hasOwnProperty.call(eventSettings, "password")).toBe(false);
        // Sanity: non-sensitive fields are still delivered.
        expect(eventSettings.host).toBe(input.host);
        expect(eventSettings.user).toBe(input.user);
        expect(eventSettings.from).toBe(input.from);
    });
});
