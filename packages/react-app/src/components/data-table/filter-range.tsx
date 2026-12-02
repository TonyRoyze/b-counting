import { useState } from "react";
import { Slider } from "@/components/custom/slider";

export function FilterRange({ label, min, max, value, onChange, format }: {
  label: string;
  min: number;
  max: number;
  value: number[];
  onChange: (range: number[]) => void;
  format: (value: number) => string;
}) {
  const [preview, setPreview] = useState<number | null>(null);
  const [low, high] = value;
  const position = (number: number) => ((number - min) / (max - min || 1)) * 100;
  const ghostStart = preview === null ? low : Math.min(preview, high);
  const ghostEnd = preview === null ? low : Math.max(preview, low);

  return (
    <div className="space-y-3 px-2 py-2">
      <div className="flex flex-wrap items-baseline gap-x-2 text-xs font-medium tabular-nums">
        <span>{format(low)}</span>
        <span aria-hidden="true" className="text-muted-foreground">–</span>
        <span>{format(high)}</span>
      </div>
      <div className="relative"
        onMouseMove={event => {
          const { left, width } = event.currentTarget.getBoundingClientRect();
          if (width) setPreview(min + (max - min) * Math.max(0, Math.min(1, (event.clientX - left) / width)));
        }}
        onMouseLeave={() => setPreview(null)}>
        <Slider min={min} max={min === max ? max + 1 : max} value={value} onValueChange={onChange} disabled={min === max}
          getThumbLabel={index => `${label} ${index === 0 ? "minimum" : "maximum"}`}
          getThumbValueText={format} />
        {ghostEnd > ghostStart && (
          <div aria-hidden="true" className="pointer-events-none absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-primary/30"
            style={{ left: `${position(ghostStart)}%`, width: `${position(ghostEnd) - position(ghostStart)}%` }} />
        )}
      </div>
      <div aria-hidden="true" className="flex justify-between gap-2 text-[11px] text-muted-foreground">
        <span>{format(min)}</span><span>{format(max)}</span>
      </div>
    </div>
  );
}
