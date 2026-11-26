export enum UserRole {
  User = 'user',
  Admin = 'admin',
}

export enum UserStatus {
  Unverified = 'unverified',
  Active = 'active',
  Locked = 'locked',
}

export enum PaymentMethod {
  Cod = 'cod',
  Banking = 'banking',
}

export enum PaymentStatus {
  Pending = 'pending',
  Success = 'success',
  Failed = 'failed',
  Expired = 'expired',
  Refunded = 'refunded',
}

export enum OrderStatus {
  PendingPayment = 'pending_payment',
  PendingConfirmation = 'pending_confirmation',
  Confirmed = 'confirmed',
  Shipping = 'shipping',
  DeliveryRefused = 'delivery_refused',
  Delivered = 'delivered',
  Completed = 'completed',
  Cancelled = 'cancelled',
  Returned = 'returned',
}

export enum BookStatus {
  Active = 'active',
  Hidden = 'hidden',
  Discontinued = 'discontinued',
}

export enum ContentStatus {
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected',
}

export enum BlogPostStatus {
  Draft = 'draft',
  Published = 'published',
  Archived = 'archived',
}

export enum ContactMessageStatus {
  New = 'new',
  InProgress = 'in_progress',
  Replied = 'replied',
  Closed = 'closed',
}

export enum NewsletterStatus {
  Active = 'active',
  Unsubscribed = 'unsubscribed',
}

export enum StockMovementType {
  Import = 'import',
  Sale = 'sale',
  CancelRelease = 'cancel_release',
  Return = 'return',
  RefusedReturn = 'refused_return',
  Adjustment = 'adjustment',
}

export enum StockMovementRefType {
  Order = 'order',
  Import = 'import',
  Return = 'return',
  Manual = 'manual',
}

export enum DiscountType {
  Percent = 'percent',
  Fixed = 'fixed',
}

export enum ReturnStatus {
  Requested = 'requested',
  Approved = 'approved',
  Rejected = 'rejected',
  Completed = 'completed',
}

export enum ComplaintType {
  Order = 'order',
  Product = 'product',
  Payment = 'payment',
  Service = 'service',
  Other = 'other',
}

export enum ComplaintStatus {
  New = 'new',
  InProgress = 'in_progress',
  Resolved = 'resolved',
  Rejected = 'rejected',
}

export enum ActorType {
  User = 'user',
  Admin = 'admin',
  System = 'system',
}

export enum WebhookResult {
  Matched = 'matched',
  Underpaid = 'underpaid',
  Overpaid = 'overpaid',
  Late = 'late',
  Unmatched = 'unmatched',
}
