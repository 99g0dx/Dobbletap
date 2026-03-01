import React from "react";
import { PageHeader as SharedPageHeader } from "../PageHeader";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Show back button (navigates to /admin) */
  showBack?: boolean;
  /** Right-side slot (e.g. Refresh button) */
  action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = (props) => (
  <SharedPageHeader
    {...props}
    backTo={props.showBack ? "/admin" : undefined}
    titleClassName="hidden lg:block"
    subtitleClassName="hidden lg:block mt-0 lg:mt-1"
  />
);
