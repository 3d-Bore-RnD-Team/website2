export const requiredRow = <T>(rows: readonly T[]): T => {
  const row = rows[0];
  if (row === undefined) throw new Error("expected a row");
  return row;
};
