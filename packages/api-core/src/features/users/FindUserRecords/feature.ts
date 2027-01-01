import { createFeature } from "@webiny/feature/api";
import { FindUserRecordsUseCase } from "./FindUserRecordsUseCase.js";
import { UserRecordsReader } from "./UserRecordsReader.js";

export const FindUserRecordsFeature = createFeature({
    name: "FindUserRecords",
    register(container) {
        container.register(UserRecordsReader).inSingletonScope();
        container.register(FindUserRecordsUseCase);
    }
});
