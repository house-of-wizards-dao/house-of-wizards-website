// A countdown: "2d 04h 09m" past a day, else "04:09:30".
export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return d > 0
    ? `${d}d ${pad(h)}h ${pad(m)}m`
    : `${pad(h)}:${pad(m)}:${pad(s % 60)}`;
};
