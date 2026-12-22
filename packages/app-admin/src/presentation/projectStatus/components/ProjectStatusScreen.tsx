import React from "react";
import { Heading } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Logo } from "~/base/ui/Logo.js";
import type { ProjectStatusPresenter } from "../abstractions.js";

export interface ProjectStatusScreenProps {
    screen: ProjectStatusPresenter.Screen;
}

// Same shell as the login screen, which this replaces before sign-in.
export const ProjectStatusScreen = ({ screen }: ProjectStatusScreenProps) => {
    return (
        <div
            className={"fixed inset-0 overflow-y-auto bg-neutral-light"}
            data-testid={"project-status-screen"}
            data-project-status={screen.state}
        >
            <section className={"flex min-h-screen flex-col justify-center p-lg"}>
                <div className={"mx-auto"}>
                    <Logo />
                </div>
                <div className={"mx-auto my-lg w-full max-w-[480px]"}>
                    <div className={"rounded-xl bg-neutral-base p-lg pt-md"}>
                        <Heading level={4}>{screen.title}</Heading>
                        <Text as={"div"} size={"sm"} className={"text-neutral-strong"}>
                            {screen.message}
                        </Text>
                    </div>
                </div>
            </section>
        </div>
    );
};
