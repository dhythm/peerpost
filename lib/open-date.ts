export function nextOpenDate(date: string) {
  const year = date.slice(0, 4);
  return (
    ['03-31', '06-30', '09-30', '12-31']
      .map((end) => `${year}-${end}`)
      .find((end) => end > date) ??
    `${String(Number(year) + 1).padStart(4, '0')}-03-31`
  );
}
