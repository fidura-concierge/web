import { NotFound } from "~/ui/errors";

export function meta() {
  return [{ title: "Page not found · Fidura" }];
}

export default function NotFoundRoute() {
  return <NotFound />;
}
