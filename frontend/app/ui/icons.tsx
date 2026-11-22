import type { ComponentType, ReactNode, SVGProps } from "react";
import {
  ConciergeBell,
  House,
  type LucideProps,
  Users,
  Broom as LucideBroom,
} from "lucide-react";

import type { ServiceSlug } from "~/api/client";

/** Every icon in the app: lucide icons and the few custom ones share this shape. */
export type Icon = ComponentType<LucideProps>;

/** Fine line weight used throughout the mockups. */
export const ICON_STROKE = 1.5;

type CustomProps = SVGProps<SVGSVGElement> & { size?: number | string; strokeWidth?: number | string };

function custom(displayName: string, paths: ReactNode): Icon {
  const C = ({ size = 24, strokeWidth = ICON_STROKE, ...rest }: CustomProps) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {paths}
    </svg>
  );
  C.displayName = displayName;
  return C as Icon;
}

/** Home Watch: a house protected by a shield (not in lucide). */
export const HouseShield = custom(
  "HouseShield",
  <>
    <path d="M2.5 10.5 12 3l9.5 7.5" />
    <path d="M4.5 9v11.5H12" />
    <path d="M19.5 9v2" />
    <path d="M17.5 11.75 21 13.1v2.65c0 2.35-1.5 3.9-3.5 4.75-2-.85-3.5-2.4-3.5-4.75V13.1z" />
    <path d="m16 16.2 1.1 1.1 2-2.1" />
  </>,
);

/** Home Organization: storage shelves with items (not in lucide). */
export const Shelves = custom(
  "Shelves",
  <>
    <rect x="3.5" y="2.5" width="17" height="19" rx="1" />
    <path d="M3.5 9h17M3.5 15.5h17" />
    <path d="M6.5 5h3v4h-3zM12 6.5h2.5V9H12z" />
    <path d="M7 11.25v4.25M9 11.25v4.25M14 12h3.5v3.5H14z" />
    <path d="M6 18h4.5v3.5H6z" />
  </>,
);

/** Closets & Wardrobes: a clothes hanger (not in lucide). */
export const Hanger = custom(
  "Hanger",
  <>
    <path d="M10 5.5a2 2 0 1 1 3.1 1.66c-.66.44-1.1.9-1.1 1.74V9.5" />
    <path d="M12 9.5 3.4 15.6c-.8.57-.4 1.9.6 1.9h16c1 0 1.4-1.33.6-1.9z" />
  </>,
);

/** Cleaning uses lucide's broom. */
export const Broom = LucideBroom;

/** One icon per service, matching the homepage and questionnaire headers. */
export const serviceIcons: Record<ServiceSlug, Icon> = {
  cleaning: Broom,
  "home-organization": Shelves,
  "household-management": House,
  "home-care": Users,
  "home-watch": HouseShield,
  concierge: ConciergeBell,
};
