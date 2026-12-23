import { createAbstraction } from "@webiny/feature/admin";

export interface IWcpEnvironmentNotice {
    label: string;
    description: string;
}

export interface IWcpEnvironmentNoticeViewModel {
    // `null` on a production environment, and when the environment isn't known.
    notice: IWcpEnvironmentNotice | null;
}

export interface IWcpEnvironmentNoticePresenter {
    readonly vm: IWcpEnvironmentNoticeViewModel;
}

export const WcpEnvironmentNoticePresenter = createAbstraction<IWcpEnvironmentNoticePresenter>(
    "Wcp/WcpEnvironmentNoticePresenter"
);

export namespace WcpEnvironmentNoticePresenter {
    export type Interface = IWcpEnvironmentNoticePresenter;
    export type ViewModel = IWcpEnvironmentNoticeViewModel;
    export type Notice = IWcpEnvironmentNotice;
}
