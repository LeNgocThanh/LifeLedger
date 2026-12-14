export function calculateExpense(
  items: Array<{ quantity: number; unitPrice: number; discountAmount: number }>,
  discountAmount: number,
  feeAmount: number,
  actualPaidAmount: number,
) {
  const lineTotals = items.map((item) => Math.max(0, item.quantity * item.unitPrice - item.discountAmount));
  const subtotal = items.reduce((total, item) => total + item.quantity * item.unitPrice, 0);
  const itemDiscountAmount = items.reduce((total, item) => total + item.discountAmount, 0);
  const expectedTotal = Math.max(0, subtotal - itemDiscountAmount - discountAmount + feeAmount);
  const targetMinor = Math.round(actualPaidAmount * 100);
  const totalWeight = lineTotals.reduce((total, value) => total + value, 0);
  let allocatedMinor = 0;
  const allocations = lineTotals.map((value, index) => {
    if (index === lineTotals.length - 1) return (targetMinor - allocatedMinor) / 100;
    const weight = totalWeight > 0 ? value / totalWeight : 1 / lineTotals.length;
    const valueMinor = Math.floor(targetMinor * weight);
    allocatedMinor += valueMinor;
    return valueMinor / 100;
  });

  return { subtotal, itemDiscountAmount, expectedTotal, lineTotals, allocations };
}
