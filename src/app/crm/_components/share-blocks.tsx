import Link from "next/link";
import { partToneCls, type PartTone } from "./ui";

export type ShareBlock = { key: string; name: string; value: string; amount: number; href?: string; tone?: PartTone };

/**
 * Cine cât are din întreg: fiecare bucată e lată cât partea ei, cu numele și suma
 * înăuntru, și se apasă. Pe telefon bucățile mici rămân citibile, iar rândul se derulează.
 */
export function ShareBlocks({ blocks, label }: { blocks: ShareBlock[]; label: string }) {
  const shown = blocks.filter((block) => block.amount > 0);
  if (shown.length === 0) return null;
  const cls = "flex h-full flex-col justify-end rounded-[0.25rem] bg-(--c-surface) px-3 py-2";
  return (
    <ul aria-label={label} className="-mx-4 mt-4 flex h-16 gap-0.5 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
      {shown.map((block) => {
        const body = (
          <>
            <span className="truncate text-xs text-(--c-muted)">
              {block.tone ? <span className={`mr-1.5 inline-block size-2 rounded-[2px] ${partToneCls[block.tone]}`} aria-hidden="true" /> : null}
              {block.name}
            </span>
            <span className="whitespace-nowrap font-semibold tabular-nums">{block.value}</span>
          </>
        );
        return (
          <li key={block.key} className="min-w-28 basis-0" style={{ flexGrow: block.amount }}>
            {block.href ? (
              <Link href={block.href} scroll={false} title={block.name} className={`${cls} transition-colors duration-150 hover:bg-(--c-hover)`}>{body}</Link>
            ) : (
              <span title={block.name} className={cls}>{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
