import { createFeature } from "@webiny/feature/api";
import { TeamReadShortcut } from "./TeamReadShortcut.js";

export const TeamReadShortcutFeature = createFeature({
    name: "Workflows/TeamReadShortcut",
    register(container) {
        container.register(TeamReadShortcut);
    }
});
