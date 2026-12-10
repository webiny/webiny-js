import { TextExtractor } from "@webiny/api-core/features/ai/index.js";
import { UserUploadPurpose } from "@webiny/api-file-manager/features/userUpload/UserUploadPurpose/index.js";

/** The purpose name the admin asks an upload payload for. */
export const CHAT_ATTACHMENT_PURPOSE = "ai-chat-attachment";

// 10 MB. The assistant reads an attachment as text, so a larger file would not fit its context.
const MAX_FILE_SIZE = 10 * 1024 * 1024;

/**
 * A file a user uploads into the assistant's chat. It is temporary: it is never delivered by URL,
 * and it is deleted after a day. Only types the assistant can read as text are accepted.
 */
class ChatAttachmentPurposeImpl implements UserUploadPurpose.Interface {
    readonly name = CHAT_ATTACHMENT_PURPOSE;
    readonly temporary = true;
    readonly maxFileSize = MAX_FILE_SIZE;

    constructor(private textExtractor: TextExtractor.Interface) {}

    accepts(type: string): boolean {
        return this.textExtractor.canExtract(type);
    }
}

export const ChatAttachmentPurpose = UserUploadPurpose.createImplementation({
    implementation: ChatAttachmentPurposeImpl,
    dependencies: [TextExtractor]
});
