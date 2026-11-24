import type { Customer } from '@/features/customers/types'
import type { FulfillmentStatus, Order, OrderItem, PaymentStatus } from '@/features/orders/types'

export const customerSeed: Customer[] = [
  {
    id: 'CUS-2026-001',
    name: 'Alex Johnson',
    email: 'alex.johnson@example.com',
    phone: '+1 555 010 2026',
    registeredAt: '2026-10-12',
    status: 'active',
  },
  {
    id: 'CUS-2026-002',
    name: 'Emma Williams',
    email: 'emma.williams@example.com',
    phone: '+1 555 010 2027',
    registeredAt: '2026-10-10',
    status: 'active',
  },
  {
    id: 'CUS-2026-003',
    name: 'Michael Brown',
    email: 'michael.brown@example.com',
    phone: '+1 555 010 2028',
    registeredAt: '2026-10-08',
    status: 'active',
  },
  {
    id: 'CUS-2026-004',
    name: 'Sophia Davis',
    email: 'sophia.davis@example.com',
    phone: null,
    registeredAt: '2026-10-05',
    status: 'active',
  },
  {
    id: 'CUS-2026-005',
    name: 'Daniel Wilson',
    email: 'daniel.wilson@example.com',
    phone: '+1 555 010 2030',
    registeredAt: '2026-09-28',
    status: 'inactive',
  },
  {
    id: 'CUS-2026-006',
    name: 'Olivia Martinez',
    email: 'olivia.martinez@example.com',
    phone: '+1 555 010 2031',
    registeredAt: '2026-09-20',
    status: 'active',
  },
  {
    id: 'CUS-2026-007',
    name: 'Ethan Taylor',
    email: 'ethan.taylor@example.com',
    phone: '+1 555 010 2032',
    registeredAt: '2026-09-14',
    status: 'inactive',
  },
  {
    id: 'CUS-2026-008',
    name: 'Ava Anderson',
    email: 'ava.anderson@example.com',
    phone: '+1 555 010 2033',
    registeredAt: '2026-09-08',
    status: 'active',
  },
]

// Rút gọn khai báo dòng sản phẩm trong đơn.
const ITEMS = {
  atomic: { bookId: 'BK-001', title: 'Atomic Habits', author: 'James Clear', unitPrice: 25 },
  money: { bookId: 'BK-002', title: 'The Psychology of Money', author: 'Morgan Housel', unitPrice: 20 },
  clean: { bookId: 'BK-003', title: 'Clean Code', author: 'Robert C. Martin', unitPrice: 50 },
  pragmatic: { bookId: 'BK-004', title: 'The Pragmatic Programmer', author: 'David Thomas', unitPrice: 45 },
  deep: { bookId: 'BK-005', title: 'Deep Work', author: 'Cal Newport', unitPrice: 25 },
  mockingbird: { bookId: 'BK-006', title: 'To Kill a Mockingbird', author: 'Harper Lee', unitPrice: 18 },
} satisfies Record<string, Omit<OrderItem, 'quantity'>>

type ItemKey = keyof typeof ITEMS

function order(
  id: string,
  customerId: string,
  placedAt: string,
  lines: Array<[ItemKey, number]>,
  status: FulfillmentStatus,
  paymentStatus: PaymentStatus,
): Order {
  const customer = customerSeed.find((entry) => entry.id === customerId)
  if (!customer) throw new Error(`Seed error: unknown customer ${customerId}`)
  return {
    id,
    customerId,
    customerName: customer.name,
    customerEmail: customer.email,
    customerPhone: customer.phone ?? '',
    placedAt,
    items: lines.map(([key, quantity]) => ({ ...ITEMS[key], quantity })),
    status,
    paymentStatus,
    paymentMethod: 'Credit Card',
    transactionId: id.replace('ORD', 'TXN'),
    shippingAddress: {
      name: customer.name,
      phone: customer.phone ?? '',
      street: '123 Example Street',
      city: 'New York',
      postalCode: '10001',
      country: 'United States',
    },
    internalNote: '',
  }
}

export const orderSeed: Order[] = [
  order(
    'ORD-2026-001',
    'CUS-2026-001',
    '2026-10-12',
    [
      ['atomic', 1],
      ['money', 2],
      ['clean', 1],
    ],
    'processing',
    'paid',
  ),
  order('ORD-2026-002', 'CUS-2026-002', '2026-10-11', [['atomic', 1]], 'delivered', 'paid'),
  order(
    'ORD-2026-003',
    'CUS-2026-003',
    '2026-10-10',
    [
      ['money', 1],
      ['atomic', 1],
      ['clean', 1],
    ],
    'pending',
    'pending',
  ),
  order(
    'ORD-2026-004',
    'CUS-2026-004',
    '2026-10-09',
    [
      ['atomic', 2],
      ['money', 1],
    ],
    'shipped',
    'paid',
  ),
  order('ORD-2026-005', 'CUS-2026-005', '2026-10-08', [['clean', 1]], 'pending', 'failed'),
  order(
    'ORD-2026-006',
    'CUS-2026-006',
    '2026-10-07',
    [
      ['deep', 1],
      ['money', 1],
    ],
    'confirmed',
    'paid',
  ),
  order('ORD-2026-007', 'CUS-2026-007', '2026-10-06', [['money', 1]], 'cancelled', 'refunded'),
  order(
    'ORD-2026-008',
    'CUS-2026-008',
    '2026-10-05',
    [
      ['pragmatic', 1],
      ['atomic', 1],
      ['money', 1],
      ['mockingbird', 1],
    ],
    'processing',
    'paid',
  ),
  order('ORD-2026-009', 'CUS-2026-001', '2026-10-05', [['pragmatic', 1]], 'shipped', 'paid'),
  order('ORD-2026-010', 'CUS-2026-001', '2026-09-28', [['mockingbird', 1]], 'delivered', 'paid'),
  order(
    'ORD-2026-011',
    'CUS-2026-003',
    '2026-09-24',
    [
      ['pragmatic', 2],
      ['clean', 3],
    ],
    'delivered',
    'paid',
  ),
  order(
    'ORD-2026-012',
    'CUS-2026-006',
    '2026-09-20',
    [
      ['deep', 2],
      ['atomic', 1],
    ],
    'delivered',
    'paid',
  ),
  order('ORD-2026-013', 'CUS-2026-008', '2026-09-12', [['money', 3]], 'delivered', 'paid'),
]
