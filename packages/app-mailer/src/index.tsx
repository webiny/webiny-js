export { Extension } from "./Extension.js";
export { MailerTransportSettings } from "./presentation/settings/MailerTransportSettings.js";
export { TestMailGuard, TestMailState } from "./presentation/testMail/abstractions.js";
export type { ITestMailResult } from "./presentation/testMail/abstractions.js";
export { TransportSettingsFeature } from "./features/transportSettings/feature.js";
export {
    TransportSettingsGateway,
    GetTransportSettingsUseCase,
    SaveTransportSettingsUseCase
} from "./features/transportSettings/abstractions.js";
export type {
    TransportSettingsSource,
    IGetTransportSettingsErrors,
    ISaveTransportSettingsErrors
} from "./features/transportSettings/abstractions.js";
export { SendTestMailUseCase } from "./features/sendTestMail/abstractions.js";
export type { ISendTestMailErrors } from "./features/sendTestMail/abstractions.js";
export * from "./domain/errors.js";
