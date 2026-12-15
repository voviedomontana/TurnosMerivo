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
