import { useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { categoryVar, formatMinutes } from "@/lib/format";
import type { hourlyActivity } from "@/lib/hourlyActivity";

const periods = 12;
const labelTime = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
export const periodLabel = (index: number) => `${labelTime(index * 2)}–${labelTime(index * 2 + 2)}`;

export function DayRhythm({ hours, filter, period, onPeriod }: {
  hours: ReturnType<typeof hourlyActivity>;
  filter: string | null;
  period: number | null;
  onPeriod: (period: number | null) => void;
}) {
  const pairs = useMemo(() => Array.from({ length: periods }, (_, index) => {
    const buckets = hours.slice(index * 2, index * 2 + 2);
    return { buckets, minutes: buckets[0].minutes + buckets[1].minutes };
  }), [hours]);
  const peak = pairs.reduce((best, pair, index) => pair.minutes > pairs[best].minutes ? index : best, 0);
  const maximum = Math.max(60, ...hours.map(({ minutes }) => minutes));
  const [selection, setSelection] = useState<number | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const gesture = useRef<{ id: number; x: number; y: number; left: number; width: number; drag: boolean } | null>(null);
  const skipClick = useRef(false);
  const selected = selection ?? peak;
  const current = preview ?? selected;
  const hasHours = pairs[peak].minutes > 0;
  const periodAt = (x: number, left: number, width: number) =>
    Math.max(0, Math.min(periods - 1, Math.floor((x - left) / width * periods)));

  const beginScrub = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || !hasHours) return;
    skipClick.current = false;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (width > 0) gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left, width, drag: false };
  };

  const moveScrub = (event: PointerEvent<HTMLDivElement>) => {
    const drag = gesture.current;
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.drag) {
      const horizontal = Math.abs(event.clientX - drag.x);
      if (horizontal < 6 || horizontal <= Math.abs(event.clientY - drag.y)) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.drag = true;
      setScrubbing(true);
    }
    setPreview(periodAt(event.clientX, drag.left, drag.width));
  };

  const resetScrub = () => {
    gesture.current = null;
    setScrubbing(false);
    setPreview(null);
  };

  const finishScrub = (event: PointerEvent<HTMLDivElement>) => {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    if (drag.drag) {
      const next = periodAt(event.clientX, drag.left, drag.width);
      skipClick.current = true;
      setSelection(next);
      onPeriod(next);
    }
    resetScrub();
  };

  return (
    <figure className="df-rhythm" aria-label="按小时分布的活动记录">
      <figcaption className="df-rhythm-caption">
        <span>24 小时活动分布</span>
        <span className="df-rhythm-readout">
          {hasHours ? <>{periodLabel(current)} <strong>{formatMinutes(pairs[current].minutes)}</strong></> : "暂无可绘制的时段"}
        </span>
      </figcaption>
      <div className="df-rhythm-chart" role="group" aria-label="按两小时时段筛选活动"
        data-scrubbing={scrubbing || undefined}
        onPointerDown={beginScrub}
        onPointerMove={moveScrub}
        onPointerUp={finishScrub}
        onPointerCancel={resetScrub}
        onLostPointerCapture={(event) => { if (event.target === event.currentTarget) resetScrub(); }}
        onPointerLeave={() => { if (!gesture.current?.drag) resetScrub(); }}
        onClickCapture={(event) => {
          if (skipClick.current && event.detail !== 0) {
            skipClick.current = false;
            event.stopPropagation();
          }
        }}
      >
        <div className="df-rhythm-grid" aria-hidden><i /><i /><i /><i /></div>
        {pairs.map(({ buckets, minutes }, index) => (
          <button
            key={index}
            type="button"
            className="df-rhythm-period"
            disabled={!hasHours}
            tabIndex={index === selected ? 0 : -1}
            aria-label={`${periodLabel(index)}，记录 ${formatMinutes(minutes)}`}
            aria-pressed={index === period}
            data-inspected={index === current && hasHours || undefined}
            data-scrub-trail={scrubbing && index < current || undefined}
            onClick={() => { setSelection(index); setPreview(null); onPeriod(period === index ? null : index); }}
            onPointerEnter={(event) => { if (!gesture.current?.drag && event.pointerType === "mouse") setPreview(index); }}
            onKeyDown={(event) => {
              const next = event.key === "ArrowLeft" ? Math.max(0, index - 1)
                : event.key === "ArrowRight" ? Math.min(periods - 1, index + 1)
                : event.key === "Home" ? 0 : event.key === "End" ? periods - 1 : null;
              if (next === null) return;
              event.preventDefault();
              setSelection(next);
              setPreview(null);
              event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
            }}
          >
            {buckets.map(({ minutes: hourMinutes, categories }, offset) => (
              <span key={offset} className="df-rhythm-hour" aria-hidden>
                {hourMinutes > 0 && (
                  <span className="df-rhythm-stack" style={{ height: `${hourMinutes / maximum * 100}%` }}>
                    {[...categories].map(([category, duration]) => (
                      <i key={category} style={{
                        flexGrow: duration,
                        backgroundColor: `var(${categoryVar(category)})`,
                        opacity: filter && filter !== category ? 0.25 : 1,
                      }} />
                    ))}
                  </span>
                )}
              </span>
            ))}
          </button>
        ))}
        {hasHours && (
          <span className="df-rhythm-playhead" aria-hidden
            style={{ transform: `translateX(${current * 100}%)` }} />
        )}
      </div>
      <div className="df-rhythm-axis" aria-hidden>
        {[0, 6, 12, 18, 24].map((hour) => <span key={hour}>{labelTime(hour)}</span>)}
      </div>
    </figure>
  );
}
