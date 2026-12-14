export function buildLinkedAssetPurchaseUpdate(
  input: {
    occurredAt: string;
    currency: string;
    merchantName?: string;
    merchantAddress?: string;
    merchantPhone?: string;
    paymentMethod?: string;
    orderNumber?: string;
  },
  allocatedAmount: number,
) {
  return {
    purchaseDate: input.occurredAt.slice(0, 10),
    purchasePrice: allocatedAmount.toString(),
    currency: input.currency,
    purchasePlace: input.merchantName ?? null,
    purchaseAddress: input.merchantAddress ?? null,
    sellerPhone: input.merchantPhone ?? null,
    paymentMethod: input.paymentMethod ?? null,
    orderNumber: input.orderNumber ?? null,
  };
}
