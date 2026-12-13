import { createFeature } from "@webiny/feature/api";
import { CandidateFolderReadRules } from "./CandidateFolderReadRules.js";

export const CandidateFolderReadRulesFeature = createFeature({
    name: "Workflows/CandidateFolderReadRules",
    register(container) {
        container.register(CandidateFolderReadRules);
    }
});
