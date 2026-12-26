import { Result } from "@webiny/feature/api";
import type { MailerService } from "@webiny/api-mailer";

export class InertMailer implements MailerService.Interface {
    public async sendMail<T = any>(): MailerService.Return<T> {
        return Result.ok({ result: null, error: null });
    }

    public async isConfigured(): Promise<boolean> {
        return false;
    }
}
