export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className="relative grid h-8 w-8 place-items-center rounded-[6px] bg-accent text-white">
        <span className="text-[15px] font-black leading-none">벽</span>
        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-paper bg-ink" />
      </span>
      <span className={`text-xl font-black tracking-tight ${light ? "text-paper" : "text-ink"}`}>벽자리</span>
    </span>
  );
}
