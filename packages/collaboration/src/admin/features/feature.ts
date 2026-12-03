import { createFeature } from "@webiny/feature/admin";
import { CollaborationGateway } from "./api/CollaborationGateway.js";
import { ListThreadsUseCase } from "./listThreads/ListThreadsUseCase.js";
import { CreateThreadUseCase } from "./createThread/CreateThreadUseCase.js";
import { ReplyToThreadUseCase } from "./replyToThread/ReplyToThreadUseCase.js";
import { ResolveThreadUseCase } from "./resolveThread/ResolveThreadUseCase.js";
import { ReopenThreadUseCase } from "./reopenThread/ReopenThreadUseCase.js";
import { DeleteThreadUseCase } from "./deleteThread/DeleteThreadUseCase.js";
import { UpdateMessageUseCase } from "./updateMessage/UpdateMessageUseCase.js";
import { DeleteMessageUseCase } from "./deleteMessage/DeleteMessageUseCase.js";
import { ListMentionableUsersUseCase } from "./listMentionableUsers/ListMentionableUsersUseCase.js";

/**
 * The collaboration use cases and the gateway they share.
 */
export const CollaborationFeature = createFeature({
    name: "Collaboration/Api",
    register(container) {
        container.register(CollaborationGateway).inSingletonScope();
        container.register(ListThreadsUseCase);
        container.register(CreateThreadUseCase);
        container.register(ReplyToThreadUseCase);
        container.register(ResolveThreadUseCase);
        container.register(ReopenThreadUseCase);
        container.register(DeleteThreadUseCase);
        container.register(UpdateMessageUseCase);
        container.register(DeleteMessageUseCase);
        container.register(ListMentionableUsersUseCase);
    }
});
