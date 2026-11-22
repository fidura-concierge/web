import { Outlet } from "react-router";

import { SiteHeader } from "~/ui/SiteHeader";

/** Pages that show the normal site header (everything except checkout). */
export default function SiteLayout() {
  return (
    <>
      <SiteHeader />
      <Outlet />
    </>
  );
}
