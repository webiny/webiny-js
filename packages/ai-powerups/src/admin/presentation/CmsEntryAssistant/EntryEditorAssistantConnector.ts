import { compareStructural } from "mobx";
import { reaction } from "mobx";
import { AssistantClientTools } from "@webiny/app-admin";
import { AssistantPageContext } from "@webiny/app-admin";
import { ToolPipelineRunner } from "@webiny/app-admin";
import { ToolRegistry } from "@webiny/app-admin";
import { describeValueTools } from "~/admin/presentation/WbAiContext/describeValueTools.js";
import { EntryEditorAssistantConnector as Abstraction } from "./abstractions.js";
import { createEntryEditorTools } from "./entryEditorTools.js";
import type { EntryEditorAccess } from "./entryEditorTools.js";
import { describeEntry } from "./describeEntry.js";

interface Connection {
    /*
     * Made once per editor. A call in flight runs only if the tools it was offered are still
     * registered, so taking these same tools away and back keeps it valid.
     */
    tools: AssistantClientTools.Tool[];
    /** Set while the tools are on offer. */
    registration: AssistantClientTools.Owner | null;
    /** Set while the entry is described. */
    context: AssistantPageContext.Owner | null;
    dispose: () => void;
}

class EntryEditorAssistantConnectorImpl implements Abstraction.Interface {
    private connection: Connection | null = null;

    constructor(
        private clientTools: AssistantClientTools.Interface,
        private pageContext: AssistantPageContext.Interface,
        private pipelineRunner: ToolPipelineRunner.Interface,
        private toolRegistry: ToolRegistry.Interface
    ) {}

    attach(source: Abstraction.Source): void {
        this.detach();

        const access: EntryEditorAccess = {
            form: () => {
                const state = source.state();
                if (!state) {
                    throw new Error("No entry is loaded in the editor.");
                }
                return state.form;
            },
            resolveValues: async value => {
                const resolved = await this.pipelineRunner.resolve(value);
                // The runner keeps the shape it is given: an object of values comes back as one.
                return resolved as Record<string, unknown>;
            },
            valueTools: () => describeValueTools(this.toolRegistry)
        };

        const connection: Connection = {
            tools: createEntryEditorTools(access),
            registration: null,
            context: null,
            dispose: () => undefined
        };
        this.connection = connection;

        // The outline follows the form as it changes, by hand or by the assistant.
        const describe = reaction(
            () => {
                const state = source.state();
                return state ? describeEntry(state) : null;
            },
            context => this.describe(connection, context),
            { fireImmediately: true, equals: compareStructural }
        );

        // An entry the user can't save offers no tools to change it.
        const offer = reaction(
            () => source.state() !== null && source.canEdit(),
            editable => this.offerTools(connection, editable),
            { fireImmediately: true }
        );

        connection.dispose = () => {
            describe();
            offer();
        };
    }

    detach(): void {
        const connection = this.connection;
        if (!connection) {
            return;
        }
        connection.dispose();
        this.describe(connection, null);
        this.offerTools(connection, false);
        this.connection = null;
    }

    private describe(connection: Connection, context: AssistantPageContext.Data | null): void {
        if (!context) {
            if (connection.context) {
                this.pageContext.clear(connection.context);
                connection.context = null;
            }
            return;
        }
        if (connection.context) {
            this.pageContext.update(connection.context, context);
            return;
        }
        connection.context = this.pageContext.set(context);
    }

    private offerTools(connection: Connection, editable: boolean): void {
        if (!editable && connection.registration) {
            this.clientTools.unregister(connection.registration);
            connection.registration = null;
        }
        if (editable && !connection.registration) {
            connection.registration = this.clientTools.register(connection.tools);
        }
    }
}

export const EntryEditorAssistantConnectorImplementation = Abstraction.createImplementation({
    implementation: EntryEditorAssistantConnectorImpl,
    dependencies: [AssistantClientTools, AssistantPageContext, ToolPipelineRunner, ToolRegistry]
});
