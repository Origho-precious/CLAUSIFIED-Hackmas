export function Switch({ on, label, toggle }: { on: boolean; label: string; toggle: () => void }) {
  return (
    <button
      type="button"
      className="toggle relative h-8 w-9 flex-none"
      aria-label={label}
      role="switch"
      aria-checked={on}
      onClick={toggle}
    >
      <i />
    </button>
  );
}
