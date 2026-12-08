import { useEffect } from "react";
import { useMemo } from "react";
import { useState } from "react";
import { autorun } from "mobx";
import { SteppedProgressPresenter } from "./presenters/index.js";
import { type SteppedProgressPresenterParams } from "./presenters/index.js";
import type { SteppedProgressProps } from "./SteppedProgress.js";

export const useSteppedProgress = (props: SteppedProgressProps) => {
    const params: SteppedProgressPresenterParams = useMemo(
        () => ({
            items: props.items
        }),
        [props.items]
    );

    const presenter = useMemo(() => {
        return new SteppedProgressPresenter();
    }, []);

    useEffect(() => {
        presenter.init(params);
    }, [params]);

    const [vm, setVm] = useState(presenter.vm);

    useEffect(() => {
        return autorun(() => {
            setVm(presenter.vm);
        });
    }, [presenter]);

    return { vm };
};
