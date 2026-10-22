// Account queries backed by mock data until the backend endpoints exist.
import { addresses, currentUser, orders, paymentMethods } from "@/lib/data/account";

export async function getCurrentUser() {
  return currentUser;
}

export async function getOrders() {
  return orders;
}

export async function getOrderById(id: string) {
  return orders.find((order) => order.id === id);
}

export async function findOrder(orderNumber: string, email: string) {
  return orders.find(
    (order) =>
      order.orderNumber.toLowerCase() === orderNumber.trim().toLowerCase() &&
      order.email.toLowerCase() === email.trim().toLowerCase(),
  );
}

export async function getAddresses() {
  return addresses;
}

export async function getPaymentMethods() {
  return paymentMethods;
}
