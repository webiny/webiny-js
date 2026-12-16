import type React from "react";
import type { SidePanelProps } from "@webiny/admin-ui";
import { createVoidComponent } from "@webiny/app";
import { makeDecoratable } from "@webiny/app";

export interface AiChatsPanelProps {
    /** Sizes the panel's height to its host. The admin frame uses `h-main-content`. */
    className?: string;
    width?: number;
    /**
     * Set by a host that decides itself when the panel shows, such as the Website Builder editor: the panel
     * then always renders, and its close button calls this. Without it the panel shows while the AI
     * chats presenter says it is open.
     */
    onClose?: () => void;
    /** The close button's label and icon, for a host where closing collapses the panel. */
    closeLabel?: string;
    closeIcon?: React.JSX.Element;
    /**
     * Draws the panel around its content: the title, the back button, the header's buttons and the
     * body. Default: `SidePanel`. A host with a header of its own passes a frame that puts the
     * buttons there. With a frame the panel always renders, like with `onClose`, and its buttons
     * are a size smaller, since a host's header row is smaller than `SidePanel`'s.
     */
    frame?: React.ComponentType<SidePanelProps>;
}

/**
 * The AI chats side panel, for a screen that renders without the admin frame (the Website Builder
 * editor) and still wants the assistant beside it. Renders nothing until an admin UI package
 * decorates it; `@webiny/app-admin-ui` does.
 */
export const AiChatsPanelRenderer = makeDecoratable(
    "AiChatsPanelRenderer",
    createVoidComponent<AiChatsPanelProps>()
);
