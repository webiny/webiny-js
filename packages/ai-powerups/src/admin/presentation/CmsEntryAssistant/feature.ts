import { createFeature } from "@webiny/feature/admin";
import { EntryEditorAssistantConnector } from "./abstractions.js";
import { EntryEditorAssistantConnectorImplementation } from "./EntryEditorAssistantConnector.js";

export const EntryEditorAssistantFeature = createFeature({
    name: "CmsEntryAssistant/EntryEditor",
    register(container) {
        container.register(EntryEditorAssistantConnectorImplementation).inSingletonScope();
    },
    resolve(container) {
        return { connector: container.resolve(EntryEditorAssistantConnector) };
    }
});
