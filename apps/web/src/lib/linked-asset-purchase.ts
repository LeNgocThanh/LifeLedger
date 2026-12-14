export function buildLinkedAssetPurchaseUpdate(
  input: {
    purchaseDate: string;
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
    purchaseDate: input.purchaseDate,
    purchasePrice: allocatedAmount.toString(),
    currency: input.currency,
    purchasePlace: input.merchantName ?? null,
    purchaseAddress: input.merchantAddress ?? null,
    sellerPhone: input.merchantPhone ?? null,
    paymentMethod: input.paymentMethod ?? null,
    orderNumber: input.orderNumber ?? null,
  };
}
