export function optionKey(attrs: { option: string }[]): string {
  return attrs
    .map(a => a.option)
    .sort()
    .join('|');
}

export function cartesianProduct(arrays: string[][]): string[][] {
  if (arrays.length === 0) return [[]];
  const [first, ...rest] = arrays;
  const restProduct = cartesianProduct(rest);

  return first.flatMap(option => restProduct.map(combo => [option, ...combo]));
}
