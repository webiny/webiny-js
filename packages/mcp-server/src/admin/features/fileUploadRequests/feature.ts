import { createFeature } from "@webiny/feature/admin";
import { GetFileUploadRequestUseCase as GetAbstraction } from "./abstractions.js";
import { CompleteFileUploadRequestUseCase as CompleteAbstraction } from "./abstractions.js";
import { FileUploadRequestGraphQLGateway } from "./FileUploadRequestGraphQLGateway.js";
import { GetFileUploadRequestUseCase } from "./GetFileUploadRequestUseCase.js";
import { CompleteFileUploadRequestUseCase } from "./CompleteFileUploadRequestUseCase.js";

export const FileUploadRequestsFeature = createFeature({
    name: "Mcp/FileUploadRequests",
    register(container) {
        container.register(FileUploadRequestGraphQLGateway).inSingletonScope();
        container.register(GetFileUploadRequestUseCase);
        container.register(CompleteFileUploadRequestUseCase);
    },
    resolve(container) {
        return {
            get: container.resolve(GetAbstraction),
            complete: container.resolve(CompleteAbstraction)
        };
    }
});
