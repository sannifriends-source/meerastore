import { db } from "./firebase-config.js";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const ordersCol = collection(db, "orders");
let liveOrders = [];

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getOrderTimestamp(order) {
  if (typeof order.createdAt === "number") return order.createdAt;
  if (order.createdAt && typeof order.createdAt.toMillis === "function") {
    return order.createdAt.toMillis();
  }
  const parsed = Date.parse(order.date || order.createdAt || "");
  return Number.isNaN(parsed) ? 0 : parsed;
}

function getOrdersContainer() {
  return (
    document.getElementById("ordersList") ||
    document.getElementById("adminOrdersList") ||
    document.getElementById("orderDetailsList")
  );
}

function getOrderBadge() {
  return (
    document.getElementById("orderCountBadge") ||
    document.getElementById("ordersCount")
  );
}

function renderOrders() {
  const container = getOrdersContainer();
  const badge = getOrderBadge();

  if (badge) {
    badge.innerText =
      liveOrders.length + (liveOrders.length === 1 ? " order" : " orders");
  }

  if (!container) return;

  if (liveOrders.length === 0) {
    container.innerHTML = "<p>Abhi koi order nahi aaya hai.</p>";
    return;
  }

  container.innerHTML = liveOrders
    .map((order) => {
      const customer = order.customer || {};
      const name = escapeHtml(
        order.customerName || customer.name || "Customer"
      );
      const phone = escapeHtml(customer.phone || order.phone || "N/A");
      const address = escapeHtml(
        order.address || customer.address || "Address nahi diya"
      );
      const dateText = escapeHtml(order.date || "Recent");
      const status = escapeHtml(order.status || "Pending");
      const items = Array.isArray(order.items) ? order.items : [];

      const itemsHtml =
        items.length > 0
          ? items
              .map((it) => {
                const itemName = escapeHtml(it.name || "Item");
                const weight = it.weight ? ` (${escapeHtml(it.weight)})` : "";
                const qty = escapeHtml(it.qty || it.quantity || 1);
                const price = escapeHtml(it.price || 0);
                return `<li>${itemName}${weight} × ${qty} — ₹${price}</li>`;
              })
              .join("")
          : "<li>Items detail nahi hai</li>";

      const totalAmount =
        order.total ??
        items.reduce(
          (sum, it) =>
            sum +
            Number(it.price || 0) * Number(it.qty || it.quantity || 1),
          0
        );

      return `
        <div class="admin-item" style="flex-direction:column;align-items:stretch;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
            <div>
              <strong>${name}</strong> · <span class="badge-weight">${status}</span><br>
              <small>📞 ${phone} | 🕒 ${dateText}</small><br>
              <small>📍 ${address}</small>
            </div>
            <div style="text-align:right;">
              <span class="badge-price">Total: ₹${escapeHtml(totalAmount)}</span>
            </div>
          </div>
          <ul style="margin:0;padding-left:18px;font-size:14px;">${itemsHtml}</ul>
          <div class="btn-row">
            <button type="button" class="sec-btn" onclick="updateOrderStatus('${order.docId}', 'Confirmed')">Confirm</button>
            <button type="button" onclick="updateOrderStatus('${order.docId}', 'Delivered')">Delivered</button>
            <button type="button" class="del-btn" onclick="deleteOrder('${order.docId}')">Delete</button>
          </div>
        </div>
      `;
    })
    .join("");
}

async function updateOrderStatus(orderId, newStatus) {
  try {
    await updateDoc(doc(db, "orders", orderId), { status: newStatus });
  } catch (err) {
    alert("Status update karne mein error aaya: " + err.message);
  }
}

window.updateOrderStatus = updateOrderStatus;

async function deleteOrder(orderId) {
  const ok = confirm(
    "Kya aap is order ko delete karna chahte hain? (Yes / No)"
  );
  if (!ok) return;

  try {
    await deleteDoc(doc(db, "orders", orderId));
  } catch (err) {
    alert("Order delete karne mein error aaya: " + err.message);
  }
}

window.deleteOrder = deleteOrder;

async function clearAllOrders() {
  if (liveOrders.length === 0) {
    alert("Clear karne ke liye koi order nahi hai.");
    return;
  }

  const ok = confirm(
    "Kya aap sabhi orders delete karna chahte hain? (Yes / No)"
  );
  if (!ok) return;

  try {
    const batch = writeBatch(db);
    liveOrders.forEach((order) => {
      batch.delete(doc(db, "orders", order.docId));
    });
    await batch.commit();
  } catch (err) {
    alert("Orders clear karne mein error aaya: " + err.message);
  }
}

window.clearAllOrders = clearAllOrders;

function listenToOrders() {
  onSnapshot(
    ordersCol,
    (snap) => {
      liveOrders = snap.docs.map((d) => ({
        docId: d.id,
        ...d.data()
      }));
      liveOrders.sort((a, b) => getOrderTimestamp(b) - getOrderTimestamp(a));
      renderOrders();
    },
    (err) => {
      console.error("Orders listener error:", err);
      const badge = getOrderBadge();
      if (badge) badge.innerText = "Error";
    }
  );
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", listenToOrders);
} else {
  listenToOrders();
}