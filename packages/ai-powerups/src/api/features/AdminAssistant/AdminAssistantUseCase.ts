import type { ModelMessage } from "ai";
import type { ToolSet } from "ai";
import { Ai } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkTools } from "@webiny/api-core/features/ai/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import {
    ResolveAiCapabilityUseCase,
    withAdditionalInstructions
} from "~/api/features/Capabilities/index.js";
import { AiCapabilityNotConfiguredError } from "~/api/features/Capabilities/index.js";
import { GetAiChatUseCase } from "~/api/features/AiChats/GetAiChat/index.js";
import { SaveAiChatUseCase } from "~/api/features/AiChats/SaveAiChat/index.js";
import { canRetrySave } from "~/api/features/AiChats/domain/canRetrySave.js";
import { AdminAssistantConfig } from "./abstractions.js";
import { ADMIN_ASSISTANT_CAPABILITY } from "./capability.js";
import { AdminAssistantUseCase as Abstraction } from "./abstractions.js";
import type { AdminAssistantParams } from "./abstractions.js";
import { isReadOnlyTool } from "@webiny/api-core/features/ai/index.js";
import { toPendingApproval } from "./approvals.js";
import type { PendingApproval } from "./approvals.js";
import type { AdminAssistantEvent } from "./events.js";
import { FOLLOW_UPS_TOOL } from "./followUps.js";
import { followUpsTool } from "./followUps.js";
import { readFollowUps } from "./followUps.js";
import { answeredWithFollowUps } from "./answeredWithFollowUps.js";
import { answerOnLastStep } from "./answerOnLastStep.js";
import { unansweredApprovals } from "./unansweredApprovals.js";
import { decidesExactly } from "./decidesExactly.js";
import { describePageContext } from "./describePageContext.js";
import type { ClientToolCall } from "./clientTools/index.js";
import { answersExactly } from "./clientTools/index.js";
import { toClientToolSet } from "./clientTools/index.js";
import { unansweredClientCalls } from "./clientTools/index.js";
import { toAnswersMessage } from "./toAnswersMessage.js";
import { AiPromptContextBuilder } from "~/api/features/AiPromptContext/index.js";
import { checkAdditionalFilesAccess } from "~/api/features/AiPromptContext/checkAdditionalFilesAccess.js";
import { createReadProjectFileTool } from "~/api/features/AiPromptContext/ReadProjectFileTool.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { parsePromptContext } from "./promptContext.js";
import { describeAttachedFiles } from "./promptContext.js";

/** The subset of the AI SDK's stream parts this use case reacts to. */
interface StreamPart {
    type: string;
    text?: string;
    toolName?: string;
    toolCallId?: string;
    input?: unknown;
    /** Set on a call the SDK could not parse. It answers it with an error itself. */
    invalid?: boolean;
    approvalId?: string;
    toolCall?: {
        toolName: string;
        input: unknown;
    };
    error?: unknown;
}

const toMessage = (error: unknown): string => {
    return error instanceof Error ? error.message : String(error);
};

type ErrorEvent = Extract<AdminAssistantEvent, { type: "error" }>;
type SaveEvent = Extract<AdminAssistantEvent, { type: "saved" | "not-saved" }>;

/** Said to the model for an approval left unanswered when the user asked something else instead. */
const SUPERSEDED_REASON = "The user asked something else instead of deciding.";

/** Said to the model for a browser call left unanswered when the user asked something else. */
const SUPERSEDED_CALL = "Not run: the user asked something else before it ran.";

/**
 * The terminal error event. Only a project with no model set up gets a code: it is the one failure
 * the client handles on its own. Codes from provider SDKs or Node (`ECONNRESET`) stay out, so the
 * client has a known set to handle.
 */
const toErrorEvent = (error: unknown): ErrorEvent => {
    const event: ErrorEvent = { type: "error", message: toMessage(error) };
    if (error instanceof AiCapabilityNotConfiguredError) {
        event.code = error.code;
    }
    return event;
};

interface ApprovalRequestPart {
    approvalId: string;
    toolCall: {
        toolName: string;
        input: unknown;
    };
}

/**
 * Answers a question about the project by running an agent loop over the registered `AiSdkToolDefinition`s.
 *
 * Writes are gated. A tool that does not declare `readOnlyHint` is never executed on the model's word
 * alone — the loop pauses and the pending call is returned for a human to approve. Everything runs
 * under the caller's identity, so each tool is checked against that user's own permissions.
 */
class AdminAssistantUseCaseImpl implements Abstraction.Interface {
    constructor(
        private readonly ai: Ai.Interface,
        private readonly aiSdkTools: AiSdkTools.Interface,
        private readonly declarations: AiSdkToolDefinition.Interface[],
        private readonly identityContext: IdentityContext.Interface,
        private readonly config: AdminAssistantConfig.Interface,
        private readonly resolveCapability: ResolveAiCapabilityUseCase.Interface,
        private readonly getChat: GetAiChatUseCase.Interface,
        private readonly saveChat: SaveAiChatUseCase.Interface,
        private readonly promptContextBuilder: AiPromptContextBuilder.Interface,
        private readonly getFile: GetFileUseCase.Interface
    ) {}

    async *stream(params: AdminAssistantParams): AsyncIterable<AdminAssistantEvent> {
        let prepared;

        /*
         * An auth failure has to arrive as an event, not a thrown error: by the time a transport is
         * iterating this it has already committed to a 200 and a stream, so there is no status code
         * left to change.
         */
        try {
            prepared = await this.prepare(params);
        } catch (error) {
            yield toErrorEvent(error);
            return;
        }

        const { request, history, clientToolNames } = prepared;
        const pending: PendingApproval[] = [];
        const clientCalls: ClientToolCall[] = [];
        /*
         * Each step's text arrives with no separator, so the line before a tool call and the answer
         * after it ran together ("I'll look that up.3 products are on sale."). Text that resumes after
         * tool work starts a new paragraph instead.
         */
        let wroteText = false;
        let toolsSinceText = false;
        /*
         * Held until the run ends. Suggestions made alongside a proposed change would be about the
         * moment before the user decided, and would still be on screen after they ran or rejected it.
         */
        let followUps: string[] = [];

        yield { type: "start", model: request.model };

        try {
            const result = await this.ai.streamText(request);

            for await (const part of result.fullStream as AsyncIterable<StreamPart>) {
                if (part.type === "text-delta" && part.text) {
                    const text = wroteText && toolsSinceText ? `\n\n${part.text}` : part.text;
                    wroteText = true;
                    toolsSinceText = false;
                    yield { type: "text", text };
                    continue;
                }

                /*
                 * The follow-ups call is how the model passes suggestions, not work the user asked
                 * for, so it gets no chip. Its result is skipped below for the same reason.
                 */
                if (part.type === "tool-call" && part.toolName === FOLLOW_UPS_TOOL) {
                    followUps = readFollowUps(part.input);
                    continue;
                }

                // A rejected follow-ups call has no bearing on the answer, so it is not a failed step.
                if (
                    (part.type === "tool-result" || part.type === "tool-error") &&
                    part.toolName === FOLLOW_UPS_TOOL
                ) {
                    continue;
                }

                if (part.type === "tool-call" && part.toolName) {
                    toolsSinceText = true;
                    yield { type: "tool-call", name: part.toolName };
                    /*
                     * The SDK does not run these: the browser does, once the run has paused. Not an
                     * invalid one, which the SDK has already answered with its parse error.
                     */
                    if (clientToolNames.has(part.toolName) && part.toolCallId && !part.invalid) {
                        clientCalls.push({
                            toolCallId: part.toolCallId,
                            toolName: part.toolName,
                            input: part.input
                        });
                    }
                    continue;
                }

                if (part.type === "tool-result" && part.toolName) {
                    yield { type: "tool-result", name: part.toolName };
                    continue;
                }

                /*
                 * A tool threw. Deliberately not terminal, unlike the stream-level `error` below:
                 * the SDK hands the message to the model, which typically fixes its arguments and
                 * tries again, so ending the run here would abort a recoverable turn. Every tool
                 * reports failure this way, so an unhandled `tool-error` leaves the call with no
                 * outcome at all.
                 */
                if (part.type === "tool-error" && part.toolName) {
                    yield {
                        type: "tool-error",
                        name: part.toolName,
                        message: toMessage(part.error)
                    };
                    continue;
                }

                if (part.type === "tool-approval-request" && part.approvalId && part.toolCall) {
                    pending.push(
                        toPendingApproval(
                            part.approvalId,
                            part.toolCall.toolName,
                            part.toolCall.input,
                            this.declarations
                        )
                    );
                    continue;
                }

                if (part.type === "error") {
                    yield toErrorEvent(part.error);
                    return;
                }
            }

            if (pending.length > 0) {
                yield { type: "approval", approvals: pending };
            }
            if (clientCalls.length > 0) {
                yield { type: "client-tools", calls: clientCalls };
            }
            if (pending.length === 0 && clientCalls.length === 0 && followUps.length > 0) {
                yield { type: "follow-ups", questions: followUps };
            }

            /*
             * `responseMessages`, not `response.messages`: the former is the ACCUMULATED history of
             * every step, the latter only the final step's. Resuming after an approval needs the step
             * that carried the approval request, so the narrower one silently broke every write —
             * the SDK could not match the approvalId, and the model simply proposed the change again.
             *
             * Awaited only after the stream drains: these settle when the run finishes, so reading
             * them earlier would block the loop above and defeat the point of streaming.
             *
             * A run paused on an approval is saved too: the decision resumes it from storage.
             */
            const messages = [...history, ...(await result.responseMessages)];
            yield await this.save(params.chatId, messages);
            yield { type: "done", steps: (await result.steps).length };
        } catch (error) {
            yield toErrorEvent(error);
        }
    }

    /**
     * Stores the conversation after a run, as a new chat on the first question. Failing to store it
     * does not undo the answer, which the user has already read, so it is reported, not thrown.
     * Whether asking again could save it is for the chats feature to say.
     */
    private async save(chatId: string | undefined, messages: ModelMessage[]): Promise<SaveEvent> {
        const input: SaveAiChatUseCase.Input = { messages };
        if (chatId) {
            input.id = chatId;
        }

        try {
            const result = await this.saveChat.execute(input);
            if (result.isFail()) {
                const retryable = canRetrySave(result.error);
                return { type: "not-saved", message: result.error.message, retryable };
            }

            const { id, title, createdOn, savedOn } = result.value;
            return { type: "saved", chat: { id, title, createdOn, savedOn } };
        } catch (error) {
            // Every failure the save expects is a result, so a throw is a bug that would repeat.
            return { type: "not-saved", message: toMessage(error), retryable: false };
        }
    }

    /**
     * The conversation the model sees: the saved chat, then either what its paused run waits for or
     * the new question. A new question on a chat still paused rejects what was waiting first, since a
     * request with no answer is something the provider refuses.
     */
    private async history(params: AdminAssistantParams): Promise<ModelMessage[]> {
        const stored: ModelMessage[] = [];
        if (params.chatId) {
            const chat = await this.getChat.execute(params.chatId);
            if (chat.isFail()) {
                throw chat.error;
            }
            stored.push(...chat.value.messages);
        }

        const waiting = unansweredApprovals(stored);
        const waitingCalls = unansweredClientCalls(stored);

        if (!params.prompt) {
            if (waiting.length === 0 && waitingCalls.length === 0) {
                throw new Error("Nothing in this chat is waiting for a decision.");
            }
            // Both are checked even when empty: a decision sent to a run waiting on none is stale.
            if (!decidesExactly(params.decisions, waiting)) {
                throw new Error("This decision is not for the changes waiting in this chat.");
            }
            if (!answersExactly(params.toolResults ?? [], waitingCalls)) {
                throw new Error("These results are not for the calls waiting in this chat.");
            }
            const answers = toAnswersMessage(params.decisions, params.toolResults ?? []);
            return [...stored, answers];
        }

        const history = [...stored];
        if (waiting.length > 0 || waitingCalls.length > 0) {
            const rejected = waiting.map(approvalId => ({
                approvalId,
                approved: false,
                reason: SUPERSEDED_REASON
            }));
            /*
             * Calls the browser ran while the run also waited for an approval come with the new
             * question: those changes were made, so the model is told what they came to. Only the
             * calls that did not run are reported as not run.
             */
            const results = params.toolResults ?? [];
            const byCallId = results.map(result => [result.toolCallId, result] as const);
            const ran = new Map(byCallId);
            const answered = waitingCalls.map(call => {
                const result = ran.get(call.toolCallId);
                if (result && result.toolName === call.toolName) {
                    return result;
                }
                return { ...call, error: SUPERSEDED_CALL };
            });
            const answers = toAnswersMessage(rejected, answered);
            history.push(answers);
        }
        history.push({ role: "user", content: params.prompt });
        return history;
    }

    /**
     * Everything a run needs: the identity check, the conversation so far, which tools may run
     * unattended, and the fully-formed model request.
     */
    private async prepare(params: AdminAssistantParams): Promise<{
        request: Ai.GenerateTextParams;
        history: ModelMessage[];
        clientToolNames: Set<string>;
    }> {
        if (this.identityContext.getIdentity().isAnonymous()) {
            throw new NotAuthorizedError();
        }

        const history = await this.history(params);
        const voice = await this.promptContext(params);

        const serverTools = {
            ...this.aiSdkTools.getToolSet(),
            ...voice.tools,
            [FOLLOW_UPS_TOOL]: followUpsTool
        };
        /*
         * A client tool never shadows a server one: a screen declaring `deleteFolder` must not turn
         * a gated server call into one the browser answers unapproved.
         */
        const clientDeclarations = (params.clientTools ?? []).filter(
            declaration => !(declaration.name in serverTools)
        );
        const clientTools = await toClientToolSet(clientDeclarations);
        const clientNames = Object.keys(clientTools);
        const clientToolNames = new Set(clientNames);
        const tools = { ...serverTools, ...clientTools };
        /*
         * Client tools need no approval: they change what is on the user's screen, in front of them,
         * where undo takes it back. What they change is a draft, which the editor saves as it changes
         * and nobody sees until it is published.
         */
        const readOnlyNames = new Set([
            ...this.declarations.filter(isReadOnlyTool).map(declaration => declaration.name),
            FOLLOW_UPS_TOOL,
            ...Object.keys(voice.tools),
            ...clientToolNames
        ]);

        /*
         * Every tool is offered. The controls are the caller's own permissions — each tool runs through
         * the same use cases as the admin UI — and the approval pause, which stops a mutating call
         * until a human has seen its exact arguments.
         */
        const activeTools = Object.keys(tools);
        const turnEndingTools = activeTools.filter(name => {
            return clientToolNames.has(name) || !readOnlyNames.has(name);
        });

        const resolution = await this.resolveCapability.execute(ADMIN_ASSISTANT_CAPABILITY);

        /*
         * Thrown rather than swallowed. Every message the resolver produces names the setting to
         * fix, and `stream` turns a throw into an `error` event, so the editor reads "pick a model
         * under Settings → AI Power-Ups → Model roles" instead of watching the assistant fail.
         */
        if (resolution.isFail()) {
            throw resolution.error;
        }

        const capability = resolution.value;

        /*
         * The screen goes after our guidance and before the project's instructions, which say they
         * take precedence over everything above them and so have to stay last.
         */
        let guidance = capability.guidance;
        if (params.pageContext) {
            const where = describePageContext(params.pageContext);
            guidance = `${guidance}\n\n${where}`;
        }
        if (voice.instructions) {
            guidance = `${guidance}\n\n${voice.instructions}`;
        }
        const system = withAdditionalInstructions(capability, guidance);

        const { stepCountIs } = await import("ai");
        const request: Ai.GenerateTextParams = {
            model: capability.model,
            connection: capability.connection,
            system,
            messages: history,
            tools,
            activeTools,
            toolChoice: "auto",
            toolApproval: ({ toolCall }: { toolCall: { toolName: string } }) => {
                return readOnlyNames.has(toolCall.toolName) ? "not-applicable" : "user-approval";
            },
            /*
             * The prompt asks for the follow-ups call before the answer, so a turn normally ends on
             * the answer text. A model that still answers first and suggests last stops on the
             * follow-ups call; see `answeredWithFollowUps`.
             */
            stopWhen: [stepCountIs(this.config.maxSteps), answeredWithFollowUps],
            prepareStep: answerOnLastStep(this.config.maxSteps, turnEndingTools)
        };

        return { request, history, clientToolNames };
    }

    /**
     * The project, personas and attached files the screen's composer controls chose, as
     * instructions plus `read_project_file` for the files.
     * Nothing when no control chose any.
     */
    private async promptContext(
        params: AdminAssistantParams
    ): Promise<{ instructions: string; tools: ToolSet }> {
        const chosen = parsePromptContext(params.controls);
        if (!chosen) {
            return { instructions: "", tools: {} };
        }

        /*
         * The builder reads file contents without a permission check, so each attached file is
         * fetched through File Manager as the user first.
         */
        const access = await checkAdditionalFilesAccess(this.getFile, chosen.additionalFileIds);
        if (access.isFail()) {
            throw new Error(`An attached file can't be read: ${access.error.message}`);
        }

        const context = await this.promptContextBuilder.execute(chosen);
        const parts = [context.toString().trim(), describeAttachedFiles(context.additionalFiles)];
        const instructions = parts.filter(Boolean).join("\n\n");

        if (context.allProjectFiles.length === 0) {
            return { instructions, tools: {} };
        }
        const tools = createReadProjectFileTool(context.allProjectFiles, context.excludedFileIds);
        return { instructions, tools };
    }

    /**
     * `result.text` is empty when the run ended on a tool call or an approval request, so fall back to
     * the most recent step that produced prose.
     */
    private extractText(result: { text: string; steps: { text: string }[] }): string {
        if (result.text) {
            return result.text;
        }

        const lastWithText = result.steps.filter(step => step.text.length > 0).pop();

        return lastWithText ? lastWithText.text : "";
    }

    private extractToolCalls(result: {
        steps: { toolCalls: { toolName: string; input: unknown }[] }[];
    }): { name: string; input: unknown }[] {
        return result.steps.flatMap(step => {
            return step.toolCalls.map(call => ({ name: call.toolName, input: call.input }));
        });
    }

    private extractPendingApprovals(result: {
        steps: { content: unknown[] }[];
    }): PendingApproval[] {
        return result.steps.flatMap(step => {
            return step.content
                .filter(part => (part as { type: string }).type === "tool-approval-request")
                .map(part => {
                    const request = part as unknown as ApprovalRequestPart;

                    return toPendingApproval(
                        request.approvalId,
                        request.toolCall.toolName,
                        request.toolCall.input,
                        this.declarations
                    );
                });
        });
    }
}

export const AdminAssistantUseCase = Abstraction.createImplementation({
    implementation: AdminAssistantUseCaseImpl,
    dependencies: [
        Ai,
        AiSdkTools,
        [AiSdkToolDefinition, { multiple: true }],
        IdentityContext,
        AdminAssistantConfig,
        ResolveAiCapabilityUseCase,
        GetAiChatUseCase,
        SaveAiChatUseCase,
        AiPromptContextBuilder,
        GetFileUseCase
    ]
});
