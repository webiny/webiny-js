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
import { ListThreadsUseCase as ListThreadsAbstraction } from "./listThreads/abstractions.js";
import { CreateThreadUseCase as CreateThreadAbstraction } from "./createThread/abstractions.js";
import { ReplyToThreadUseCase as ReplyToThreadAbstraction } from "./replyToThread/abstractions.js";
import { ResolveThreadUseCase as ResolveThreadAbstraction } from "./resolveThread/abstractions.js";
import { ReopenThreadUseCase as ReopenThreadAbstraction } from "./reopenThread/abstractions.js";
import { DeleteThreadUseCase as DeleteThreadAbstraction } from "./deleteThread/abstractions.js";
import { UpdateMessageUseCase as UpdateMessageAbstraction } from "./updateMessage/abstractions.js";
import { DeleteMessageUseCase as DeleteMessageAbstraction } from "./deleteMessage/abstractions.js";
import { ListMentionableUsersUseCase as ListMentionableUsersAbstraction } from "./listMentionableUsers/abstractions.js";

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
    },
    resolve(container) {
        return {
            listThreads: container.resolve(ListThreadsAbstraction),
            createThread: container.resolve(CreateThreadAbstraction),
            replyToThread: container.resolve(ReplyToThreadAbstraction),
            resolveThread: container.resolve(ResolveThreadAbstraction),
            reopenThread: container.resolve(ReopenThreadAbstraction),
            deleteThread: container.resolve(DeleteThreadAbstraction),
            updateMessage: container.resolve(UpdateMessageAbstraction),
            deleteMessage: container.resolve(DeleteMessageAbstraction),
            listMentionableUsers: container.resolve(ListMentionableUsersAbstraction)
        };
    }
});
