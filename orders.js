function getOrders() {
  return JSON.parse(localStorage.getItem("storeOrders")) || [];
}

function saveOrders(list) {
  localStorage.setItem("storeOrders", JSON.stringify(list));
}

function updateOrderStatus(orderId, newStatus) {
  const updated = getOrders().map((ord) =>
    ord.orderId === orderId ? { ...ord, status: newStatus } : ord
  );
  saveOrders(updated);
  renderOrders();
}

function adjustOrderItemQty(orderId, itemIndex, delta) {
  const orders = getOrders();
  const order = orders.find((o) => o.orderId === orderId);
  if (!order || !Array.isArray(order.items) || !order.items[itemIndex]) return;

  const nextQty = (order.items[itemIndex].qty || 1) + delta;
  if (nextQty <= 0) {
    order.items.splice(itemIndex, 1);
  } else {
    order.items[itemIndex].qty = nextQty;
  }

  order.total = order.items.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1),
    0
  );

  saveOrders(orders);
  renderOrders();
}

function adjustOrderTotal(orderId) {
  const inputEl = document.getElementById("adjustTotal_" + orderId);
  if (!inputEl) return;

  const newTotal = Number(inputEl.value);
  if (isNaN(newTotal) || newTotal < 0) {
    alert("Kripya sahi total amount likhein.");
    return;
  }

  const updated = getOrders().map((ord) =>
    ord.orderId === orderId ? { ...ord, total: newTotal } : ord
  );
  saveOrders(updated);
  renderOrders();
  alert("Order amount update ho gaya!");
}

function deleteOrder(orderId) {
  const remaining = getOrders().filter((ord) => ord.orderId !== orderId);
  saveOrders(remaining);
  renderOrders();
}

function clearAllOrders() {
  localStorage.removeItem("storeOrders");
  renderOrders();
}

function renderOrders() {
  const orders = getOrders();

  // Order count badge (chahe kisi bhi ID se ho ya automatic mil jaye)
  const badge =
    document.getElementById("orderCountBadge") ||
    document.getElementById("ordersCount");
  if (badge) {
    badge.innerText = orders.length + (orders.length === 1 ? " order" : " orders");
  }

  // Orders container dhundhna (agar ID alag ho tab bhi "Sabhi Orders Clear Karein" button ke upar container bana lega)
  let container =
    document.getElementById("ordersList") ||
    document.getElementById("adminOrdersList") ||
    document.getElementById("orderDetailsList");

  if (!container) {
    const clearBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent.toLowerCase().includes("clear")
    );
    if (clearBtn && clearBtn.parentElement) {
      container = document.createElement("div");
      container.id = "ordersList";
      clearBtn.parentElement.insertBefore(container, clearBtn);
    }
  }

  if (!container) return;

  if (orders.length === 0) {
    container.innerHTML = "<p style='color:#666;margin:10px 0;'>Abhi koi order nahi aaya hai.</p>";
    return;
  }

  container.innerHTML = orders
    .slice()
    .reverse()
    .map((order) => {
      const cust = order.customer || {};
      const currentStatus = order.status || "Pending";
      const items = Array.isArray(order.items) ? order.items : [];

      const itemsHtml = items
        .map((item, idx) => {
          const qty = item.qty || 1;
          const subtotal = Number(item.price || 0) * qty;
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px dashed #e5e5e5;">
              <div>
                <strong>${item.name}</strong> ${item.weight ? `(${item.weight})` : ""}<br>
                <small>₹${item.price} x ${qty} = <strong>₹${subtotal}</strong></small>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <button type="button" onclick="adjustOrderItemQty('${order.orderId}', ${idx}, -1)" style="padding:2px 8px;cursor:pointer;">-</button>
                <span>${qty}</span>
                <button type="button" onclick="adjustOrderItemQty('${order.orderId}', ${idx}, 1)" style="padding:2px 8px;cursor:pointer;">+</button>
              </div>
            </div>
          `;
        })
        .join("");

      return `
        <div style="border:1px solid #dcdcdc;border-radius:8px;padding:14px;margin-top:12px;background:#fff;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <div>
              <strong style="font-size:15px;">${order.orderId}</strong>
              <small style="color:#666;margin-left:6px;">${order.date || ""}</small>
            </div>
            <select onchange="updateOrderStatus('${order.orderId}', this.value)" style="padding:5px 10px;border-radius:5px;border:1px solid #bbb;font-weight:600;">
              <option value="Pending" ${currentStatus === "Pending" ? "selected" : ""}>Pending</option>
              <option value="Packed" ${currentStatus === "Packed" ? "selected" : ""}>Packed</option>
              <option value="Delivered" ${currentStatus === "Delivered" ? "selected" : ""}>Delivered</option>
              <option value="Cancelled" ${currentStatus === "Cancelled" ? "selected" : ""}>Cancelled</option>
            </select>
          </div>

          <div style="font-size:14px;color:#333;line-height:1.5;margin-bottom:8px;">
            <div><strong>Naam:</strong> ${cust.name || ""} | <strong>Mobile:</strong> ${cust.phone || ""}</div>
            <div><strong>Address:</strong> ${cust.address || ""}</div>
            
          

          <div style="background:#f9fafb;padding:8px 10px;border-radius:6px;margin-bottom:10px;">
            ${itemsHtml || "<small>Koi item nahi hai.</small>"}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div style="display:flex;align-items:center;gap:6px;">
              <strong>Total (₹):</strong>
              <input
                type="number"
                id="adjustTotal_${order.orderId}"
                value="${Number(order.total || 0)}"
                style="width:90px;padding:5px 8px;border:1px solid #ccc;border-radius:5px;"
              >
              <button
                type="button"
                onclick="adjustOrderTotal('${order.orderId}')"
                style="padding:6px 10px;background:#2874f0;color:#fff;border:none;border-radius:5px;cursor:pointer;font-weight:600;"
              >
                Adjust Save
              </button>
            </div>

            <button
              type="button"
              onclick="deleteOrder('${order.orderId}')"
              style="padding:6px 12px;background:#d32f2f;color:#fff;border:none;border-radius:5px;cursor:pointer;font-weight:600;"
            >
              Order Delete
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

renderOrders();