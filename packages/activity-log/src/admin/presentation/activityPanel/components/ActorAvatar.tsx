import React from "react";
import { Avatar } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { MachineGlyph } from "./MachineGlyph.js";

interface ActorAvatarProps {
    actor: ActivityPanelPresenter.Actor;
}

/**
 * Initials for a person, a glyph for a machine, and neither for an actor the reader may not see.
 *
 * Avatar's own 24px rounded square, as comments draws it, so one colleague looks the same in both
 * panels on one screen.
 */
export const ActorAvatar = ({ actor }: ActorAvatarProps) => {
    if (actor.kind === "machine" && actor.machineIcon) {
        return (
            <Avatar
                size={"sm"}
                variant={"light"}
                fallback={
                    <Avatar.Fallback>
                        <Icon
                            size={"sm"}
                            label={actor.name}
                            icon={<MachineGlyph icon={actor.machineIcon} />}
                        />
                    </Avatar.Fallback>
                }
            />
        );
    }

    let initials = actor.initials;

    if (initials === "") {
        initials = "?";
    }

    if (actor.color === null) {
        return (
            <Avatar
                size={"sm"}
                variant={"light"}
                fallback={<Avatar.Fallback>{initials}</Avatar.Fallback>}
            />
        );
    }

    return (
        <Avatar
            size={"sm"}
            variant={"light"}
            fallback={
                <Avatar.Fallback
                    className={"text-neutral-light"}
                    // A hue drawn from the person's name, the way comments colours the same person.
                    // A colour computed per name has no class to name it.
                    style={{ backgroundColor: actor.color }}
                >
                    {initials}
                </Avatar.Fallback>
            }
        />
    );
};
