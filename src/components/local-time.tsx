"use client";

import { useEffect, useState } from "react";

const formatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Toronto",
  timeZoneName: "short",
});

/** Current time in Toronto, refreshed every 30s. Renders nothing until mounted to avoid a hydration mismatch. */
export function LocalTime() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  if (!now) return <span className="tabular-nums">&nbsp;</span>;
  return (
    <time dateTime={now.toISOString()} className="tabular-nums">
      {formatter.format(now)}
    </time>
  );
}
