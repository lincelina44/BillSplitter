export type ReceiptItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
};

export type Receipt = {
  restaurant: string;
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  tip: number;
  total: number;
};
