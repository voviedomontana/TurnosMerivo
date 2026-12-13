import { shortDay } from "./day-view-helpers";

export function DayStats({
  items,
  note,
}: {
  items: { label: string; value: string }[];
  note?: string;
}) {
  return (
    <div className="day-stats-wrap">
      <dl className="day-stats">
        {items.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="field-hint">{note}</p>}
    </div>
  );
}

export function WeekBars({
  counts,
  disabled,
  onPick,
  label,
}: {
  counts: { date: string; count: number }[];
  disabled: boolean;
  onPick: (date: string) => void;
  label: string;
}) {
  const max = Math.max(1, ...counts.map((c) => c.count));
  return (
    <nav className="week-bars" aria-label={label}>
      {counts.map(({ date, count }) => {
        const { weekday, day } = shortDay(date);
        return (
          <button
            key={date}
            type="button"
            disabled={disabled}
            aria-label={`Ver ${weekday} ${day}: ${count} ${count === 1 ? "turno" : "turnos"}`}
            onClick={() => onPick(date)}
          >
            <span className="week-bar-track" aria-hidden="true">
              <span
                className="week-bar-fill"
                style={{ height: `${(count / max) * 100}%` }}
              />
            </span>
            <span className="week-bar-count" aria-hidden="true">
              {count}
            </span>
            <span aria-hidden="true">
              {weekday} {day}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export function NowMarker({ label }: { label: string }) {
  return (
    <p className="now-marker">
      <span>Ahora · {label}</span>
    </p>
  );
}
