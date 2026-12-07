export interface OrderItem {
  key: string;
  itemIndex: number;
  prod: number;
  cut: number;
  cutName: string;
  name: string;
  cat: string;
  unitWeightKg: number;
  weightLabel: string;
  qty: number;
}

export interface AddOrderPayload {
  itemIndex: number;
  prod: number;
  cut: number;
  cutName: string;
  name: string;
  cat: string;
  unitWeightKg: number;
  weightLabel: string;
}

export interface OrderSummary {
  distinctLines: number;
  totalPacks: number;
  totalWeightKg: number;
}

export interface OrderCustomerForm {
  customerName: string;
  phone: string;
  address: string;
  notes?: string;
}

export function makeOrderKey(itemIndex: number, cut: number): string {
  return `${itemIndex}:${cut}`;
}

export function addOrderItem(items: OrderItem[], payload: AddOrderPayload): OrderItem[] {
  const key = makeOrderKey(payload.itemIndex, payload.cut);
  const existing = items.find((entry) => entry.key === key);
  if (existing) {
    return items.map((entry) =>
      entry.key === key ? { ...entry, qty: entry.qty + 1 } : entry
    );
  }
  return [...items, { ...payload, key, qty: 1 }];
}

export function updateOrderQty(items: OrderItem[], key: string, delta: number): OrderItem[] {
  return items
    .map((entry) =>
      entry.key === key ? { ...entry, qty: entry.qty + delta } : entry
    )
    .filter((entry) => entry.qty > 0);
}

export function removeOrderItem(items: OrderItem[], key: string): OrderItem[] {
  return items.filter((entry) => entry.key !== key);
}

export function computeOrderSummary(items: OrderItem[]): OrderSummary {
  let totalPacks = 0;
  let totalWeightKg = 0;
  for (const item of items) {
    totalPacks += item.qty;
    totalWeightKg += item.qty * item.unitWeightKg;
  }
  return {
    distinctLines: items.length,
    totalPacks,
    totalWeightKg: Math.round(totalWeightKg * 100) / 100,
  };
}

export function formatWeightKg(kg: number): string {
  if (kg < 1 && kg > 0) {
    return `${Math.round(kg * 1000)}g`;
  }
  const rounded = Math.round(kg * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} kg` : `${rounded.toFixed(1)} kg`;
}

export function validateOrderForm(
  form: OrderCustomerForm,
  items: OrderItem[]
): { valid: boolean; error: string } {
  if (items.length === 0) {
    return { valid: false, error: 'Add at least one product before placing an order.' };
  }
  if (!form.customerName.trim()) {
    return { valid: false, error: 'Please enter your name or business name.' };
  }
  if (!form.phone.trim() || form.phone.trim().length < 6) {
    return { valid: false, error: 'Please enter a valid contact phone number.' };
  }
  if (!form.address.trim()) {
    return { valid: false, error: 'Please enter your city or delivery address.' };
  }
  return { valid: true, error: '' };
}
