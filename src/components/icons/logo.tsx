import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-primary"
      {...props}
    >
      <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
      <path d="M15.5 8.5c-1.21.6-2.29 1.5-3.5 2.5s-1.8 2.3-2.5 3.5" />
      <path d="M8.5 15.5c1.21-.6 2.29-1.5 3.5-2.5s1.8-2.3 2.5-3.5" />
    </svg>
  );
}
