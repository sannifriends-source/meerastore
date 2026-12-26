import { db } from "./firebase-config.js";
import { collection, onSnapshot } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const ADMIN_PASS = "1234";
let liveProducts = [];

function isAuthorized() {
  return sessionStorage.getItem("isAdminLoggedIn") === "true";
}

function showDashboardUI(unlocked) {
  const lockBox = document.getElementById("dashLockBox");
  const content = document.getElementById("dashContent");
  const logoutBtn = document.getElementById("logoutDashBtn");

  if (lockBox) lockBox.style.display = unlocked ? "none" : "block";
  if (content) content.style.display = unlocked ? "block" : "none";
  if (logoutBtn) logoutBtn.style.display = unlocked ? "inline-block" : "none";
}

function lockDashboard() {
  sessionStorage.removeItem("isAdminLoggedIn");
  const passInput = document.getElementById("dashPass");
  if (passInput) passInput.value = "";
  showDashboardUI(false);
}

window.lockDashboard = lockDashboard;

function getOrders() {
  try {
    const raw = JSON.parse(localStorage.getItem("storeOrders"));
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    return [];
  }
}

function saveOrders(orders) {
  localStorage.setItem("storeOrders", JSON.stringify(orders));
}

function updateSummaryStats() {
  const orders = getOrders();
  const totalRevenue = orders
    .filter((o) => o.status !== "Cancelled")
    .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  const codCount = orders.filter((o) => (o.paymentMethod || "COD") === "COD").length;
  const onlineCount = orders.filter((o) => o.paymentMethod === "ONLINE").length;

  const prodEl = document.getElementById("statProducts");
  const revEl = document.getElementById("statRevenue");
  const ordEl = document.getElementById("statOrders");
  const mixEl = document.getElementById("statPaymentMix");

  if (prodEl) prodEl.textContent = String(liveProducts.length);
  if (revEl) revEl.textContent = String(totalRevenue);
  if (ordEl) ordEl.textContent = String(orders.length);
  if (mixEl) mixEl.textContent = `${codCount} COD / ${onlineCount} UPI`;
}

function updateOrderStatus(orderId, newStatus) {
  const orders = getOrders();
  const updated = orders.map((o) =>
    String(o.id) === String(orderId) ? { ...o, status: newStatus } : o
  );
  saveOrders(updated);
  renderOrdersTable();
}

window.updateOrderStatus = updateOrderStatus;

function renderOrdersTable() {
  const tbody = document.getElementById("ordersTableBody");
  updateSummaryStats();
  if (!tbody) return;

  const orders = getOrders();
  if (orders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6">Abhi koi order place nahi hua hai.</td></tr>`;
    return;
  }

  tbody.innerHTML = orders
    .map((order) => {
      const itemsText = Array.isArray(order.items)
        ? order.items
            .map(
              (item) =>
                `${item.name}${item.weight ? ` (${item.weight})` : ""} × ${item.qty || 1}`
            )
            .join("<br>")
        : "-";

      const isOnline = order.paymentMethod === "ONLINE";
      const payLabel = isOnline
        ? `ONLINE (${order.onlineApp || "UPI"})`
        : "COD";

      const statuses = ["Order Placed", "Packed", "Delivered", "Cancelled"];
      const statusOptions = statuses
        .map(
          (st) =>
            `<option value="${st}" ${(order.status || "Order Placed") === st ? "selected" : ""}>${st}</option>`
        )
        .join("");

      return `
        <tr>
          <td>
            <strong>#${order.id || "-"}</strong><br>
            <small>${order.date || ""}</small>
          </td>
          <td>
            <strong>${order.customerName || "Customer"}</strong><br>
            <span>${order.phone || ""}</span><br>
            <small>${order.address || ""}</small>
          </td>
          <td>${itemsText}</td>
          <td><strong>₹${Number(order.total) || 0}</strong></td>
          <td><span class="badge ${isOnline ? "online" : "cod"}">${payLabel}</span></td>
          <td>
            <select onchange="updateOrderStatus('${order.id}', this.value)">
              ${statusOptions}
            </select>
          </td>
        </tr>
      `;
    })
    .join("");
}

window.renderOrdersTable = renderOrdersTable;

function renderDashboardProducts() {
  const tbody = document.getElementById("dashProductsBody");
  updateSummaryStats();
  if (!tbody) return;

  if (liveProducts.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4">Firestore mein abhi koi product nahi hai.</td></tr>`;
    return;
  }

  tbody.innerHTML = liveProducts
    .map((p) => {
      const safeImg = p.image || "images/tea.jpg";
      return `
        <tr>
          <td>
            <img
              src="${safeImg}"
              alt="${p.name || "Product"}"
              class="mini-thumb"
              onerror="this.onerror=null;this.src='images/tea.jpg';"
            />
          </td>
          <td><strong>${p.name || ""}</strong></td>
          <td>${p.weight || "-"}</td>
          <td>₹${p.price || "0"}</td>
        </tr>
      `;
    })
    .join("");
}

function listenToProducts() {
  const productsCol = collection(db, "products");
  onSnapshot(productsCol, (snap) => {
    liveProducts = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    renderDashboardProducts();
  });
}

const loginForm = document.getElementById("dashLoginForm");
if (loginForm) {
  loginForm.addEventListener("submit", function (e) {
    e.preventDefault();
    const entered = document.getElementById("dashPass").value;
    if (entered === ADMIN_PASS) {
      sessionStorage.setItem("isAdminLoggedIn", "true");
      showDashboardUI(true);
      renderOrdersTable();
      renderDashboardProducts();
    } else {
      alert("Wrong password.");
    }
  });
}

document.addEventListener("DOMContentLoaded", function () {
  showDashboardUI(isAuthorized());
  renderOrdersTable();
  listenToProducts();
});