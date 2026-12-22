import { createFeature } from "@webiny/feature/api";
import { CandidateReadAccess } from "./CandidateReadAccess.js";

export const CandidateReadAccessFeature = createFeature({
    name: "Workflows/CandidateReadAccess",
    register(container) {
        container.register(CandidateReadAccess).inSingletonScope();
    }
});
