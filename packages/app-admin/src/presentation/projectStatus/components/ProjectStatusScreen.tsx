import React from "react";
import { Card } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ProjectStatusPresenter } from "../abstractions.js";

export interface ProjectStatusScreenProps {
    screen: ProjectStatusPresenter.Screen;
}

export const ProjectStatusScreen = ({ screen }: ProjectStatusScreenProps) => {
    return (
        <div
            className={"fixed inset-0 flex overflow-y-auto bg-neutral-light p-lg"}
            data-testid={"project-status-screen"}
            data-project-status={screen.state}
        >
            <div className={"m-auto w-full max-w-[560px]"}>
                <Card
                    title={screen.title}
                    padding={"lg"}
                    elevation={"medium"}
                    cornerSize={"md"}
                    variant={"accent"}
                >
                    <Text as={"div"}>{screen.message}</Text>
                </Card>
            </div>
        </div>
    );
};
