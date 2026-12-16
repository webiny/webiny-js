import React from "react";
import { Button } from "@webiny/admin-ui";
import { DropdownMenu } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { SidePanel } from "@webiny/admin-ui";
import type { SidePanelProps } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { AdminAssistantFeature } from "@webiny/app-admin";
import type { AiChatsPanelProps } from "@webiny/app-admin";
import { AiChatsPanelFeature } from "@webiny/app-admin";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { useIdentity } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { ReactComponent as AiIcon } from "@webiny/icons/auto_awesome.svg";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as BackIcon } from "@webiny/icons/chevron_left.svg";
import { ReactComponent as MoreIcon } from "@webiny/icons/more_vert.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete_outline.svg";
import { ReactComponent as SearchIcon } from "@webiny/icons/search.svg";
import { useAiSettingsLocation } from "~/CommandPalette/useAiSettingsLocation.js";
import { ChatConversation } from "./ChatConversation.js";
import { ChatHistory } from "./ChatHistory.js";

/**
 * The panel without its own header, for a host that draws one: the title and the header's buttons
 * become a toolbar row, the way the entry editor sidebar's other panels open with one.
 */
const EmbeddedFrame = ({
    title,
    onBack,
    backLabel = "Back",
    headerEnd,
    headerExtra,
    className,
    children
}: SidePanelProps) => {
    return (
        <div className={cn("flex h-full min-h-0 flex-col bg-neutral-base", className)}>
            <div className={"flex shrink-0 items-center gap-xs px-md pb-sm"}>
                {onBack ? (
                    <IconButton
                        variant={"ghost"}
                        size={"sm"}
                        icon={<BackIcon />}
                        aria-label={backLabel}
                        onClick={onBack}
                        className={"-ml-xs"}
                    />
                ) : null}
                <Text
                    as={"div"}
                    size={"sm"}
                    className={"min-w-0 flex-1 truncate font-semibold text-neutral-primary"}
                >
                    {title}
                </Text>
                {headerEnd}
            </div>
            {headerExtra ? <div className={"shrink-0 px-md pb-sm"}>{headerExtra}</div> : null}
            <div className={"min-h-0 flex-1 border-t-sm border-neutral-dimmed flex flex-col"}>
                {children}
            </div>
        </div>
    );
};

/**
 * The AI chats side panel: the saved chats, and the conversation the assistant holds.
 *
 * Docked beside the page rather than over it, so the admin stays usable: an answer that names a page
 * can be checked without closing the chat.
 */
const AiChatsPanelBase = ({
    className = "h-main-content",
    width,
    onClose,
    closeLabel = "Close AI chats",
    closeIcon,
    embedded = false
}: AiChatsPanelProps) => {
    const { presenter } = useFeature(AiChatsPanelFeature);
    const { presenter: assistant } = useFeature(AdminAssistantFeature);
    const { identity } = useIdentity();
    const settings = useAiSettingsLocation();
    const aiEnabled = useFeatureFlags().isEnabled("aiPowerups.adminAssistant");
    const { vm } = presenter;

    // A host that passes `onClose`, or draws the panel's header, decides when the panel shows.
    const isOpen = onClose || embedded ? true : vm.isOpen;
    const Frame = embedded ? EmbeddedFrame : SidePanel;
    // A toolbar row's buttons are a size smaller than a header's.
    const buttonSize = embedded ? "sm" : "md";
    if (!aiEnabled || !isOpen) {
        return null;
    }

    const firstName = identity?.profile?.firstName ?? "";
    const openChatId = assistant.vm.chatId;
    const busy = assistant.vm.busy;
    const close = onClose ?? (() => presenter.close());
    const startNew = () => presenter.startNew();

    if (vm.view === "history") {
        // No search until there is something to search.
        const hasChats = vm.chats.length > 0;

        return (
            <Frame
                title="AI chats"
                icon={<Icon icon={<AiIcon />} size="md" label="" color="accent" />}
                headerEnd={
                    hasChats ? (
                        <Button
                            variant="tertiary"
                            size="sm"
                            icon={<AddIcon />}
                            text="New chat"
                            disabled={busy}
                            onClick={startNew}
                        />
                    ) : null
                }
                onClose={close}
                closeLabel={closeLabel}
                closeIcon={closeIcon}
                headerExtra={
                    hasChats ? (
                        <Input
                            variant="secondary"
                            size="md"
                            placeholder="Search chats…"
                            value={vm.search}
                            onChange={search => presenter.setSearch(search)}
                            startIcon={<Icon label="Search" icon={<SearchIcon />} />}
                        />
                    ) : null
                }
                className={className}
                width={width}
            >
                <ChatHistory
                    vm={vm}
                    newChatDisabled={busy}
                    onNewChat={startNew}
                    onAskStarter={question => {
                        startNew();
                        assistant.ask(question);
                    }}
                    onSelect={chatId => presenter.select(chatId)}
                    onDelete={chatId => presenter.remove(chatId)}
                    onLoadMore={() => presenter.loadMore()}
                />
            </Frame>
        );
    }

    const openChat = vm.chats.find(chat => chat.id === openChatId);

    // The panel stays open beside the settings page, so "Try again" is one click away.
    let chooseModel: (() => void) | undefined;
    if (settings?.canOpen()) {
        chooseModel = () => settings.open();
    }

    return (
        <Frame
            title={vm.conversationTitle}
            onBack={() => presenter.showHistory()}
            backLabel="Back to AI chats"
            headerEnd={
                <>
                    <IconButton
                        variant="ghost"
                        size={buttonSize}
                        icon={<AddIcon />}
                        aria-label="New chat"
                        disabled={busy}
                        onClick={startNew}
                    />
                    {/* The only option so far is deleting the open chat, so there is no menu without one. */}
                    {openChatId ? (
                        <DropdownMenu
                            trigger={
                                <IconButton
                                    variant="ghost"
                                    size={buttonSize}
                                    icon={<MoreIcon />}
                                    aria-label="Chat options"
                                />
                            }
                        >
                            <DropdownMenu.Item
                                text="Delete chat"
                                icon={<DeleteIcon />}
                                onClick={() => presenter.remove(openChatId)}
                            />
                        </DropdownMenu>
                    ) : null}
                </>
            }
            onClose={close}
            closeLabel={closeLabel}
            closeIcon={closeIcon}
            className={className}
            width={width}
        >
            <ChatConversation
                assistant={assistant}
                firstName={firstName}
                startedOn={openChat?.createdOn}
                onStartNew={startNew}
                onChooseModel={chooseModel}
            />
        </Frame>
    );
};

export const AiChatsPanel = createReactiveComponent(AiChatsPanelBase);
