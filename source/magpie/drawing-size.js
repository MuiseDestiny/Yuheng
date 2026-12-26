export const drawingSizeKey = "apicheck.drawingSize.v1";
export const drawingSize = { min:156, max:328, step:4, initial:192 };

export function readDrawingSize(value) {
  if (typeof value !== "string" || !/^\d{3}$/.test(value)) return null;
  const size = Number(value);
  const {min,max,step} = drawingSize;
  return size >= min && size <= max && (size - min) % step === 0 ? size : null;
}
