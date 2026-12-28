import type { ReactNode } from "react";

export function IconButton({
  name,
  click,
  children,
}: {
  name: string;
  click: () => void;
  children: ReactNode;
}) {
  return (
    <button
      className="icon inline-flex h-8 w-7.5 items-center justify-center rounded-md text-[#c6c6ce] hover:bg-white/10"
      type="button"
      title={name}
      aria-label={name}
      onClick={click}
    >
      {children}
    </button>
  );
}
