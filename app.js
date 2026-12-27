import { db } from "./firebase-config.js";
import { collection, addDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const STORE_BANNER_IMAGE = "images/intial.jpg";

let products = [];
let cart = loadStoredCart();
const selectedProductVariants = {};
let selectedOnlineMethod = "";
let hasLoadedFirestoreOnce = false;

function renderStoreLoadingCard() {
  if (hasLoadedFirestoreOnce) return;

  const grid = document.getElementById("productGrid");
  if (!grid) return;

  grid.innerHTML = `
    <div class="store-loading-card">
      <img
        src="${STORE_BANNER_IMAGE}"
        alt="Meera general Store"
        onerror="this.style.display='none';"
      />
      <div class="store-loading-footer">
        <div class="store-loading-bar">
          <div class="store-loading-fill"></div>
        </div>
        <p class="store-loading-text">Loading products...</p>
      </div>
    </div>
  `;
}

function loadStoredCart() {
  try {
    const raw = JSON.parse(localStorage.getItem("storeCart"));
    if (Array.isArray(raw)) {
      return raw;
    }
  } catch (e) {}
  return [];
}

// Module load hote hi aur DOM ready hone par splash dikhao (jab tak Firestore na aaye)
renderStoreLoadingCard();
window.addEventListener("DOMContentLoaded", renderStoreLoadingCard);
function saveCart() {
  localStorage.setItem("storeCart", JSON.stringify(cart));
}

function parseProductVariants(product) {
  const weights = String(product.weight || "")
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);

  const prices = String(product.price || "")
    .split(",")
    .map((p) => Number(String(p).replace(/[^\d.]/g, "").trim()))
    .filter((n) => !isNaN(n) && n > 0);

  const len = Math.max(weights.length, prices.length, 1);
  const variants = [];

  for (let i = 0; i < len; i++) {
    variants.push({
      weight: weights[i] !== undefined ? weights[i] : (weights[0] || ""),
      price:
        prices[i] !== undefined
          ? prices[i]
          : (prices[0] !== undefined ? prices[0] : (Number(product.price) || 0))
    });
  }

  return variants;
}

function getActiveVariant(product) {
  const variants = parseProductVariants(product);
  const savedIdx = selectedProductVariants[product.id];
  if (typeof savedIdx === "number" && variants[savedIdx]) {
    return { variant: variants[savedIdx], index: savedIdx, variants };
  }
  return { variant: variants[0], index: 0, variants };
}

function renderPriceChips(productId, variants, activeIdx) {
  return variants
    .map(
      (v, idx) => `
        <button
          type="button"
          onclick="onPriceOrWeightSelect('${productId}', ${idx}, true)"
          style="padding:4px 9px;border-radius:6px;border:1px solid #ff9f00;background:${
            idx === activeIdx ? "#ff9f00" : "#fff8eb"
          };color:${idx === activeIdx ? "#fff" : "#222"};font-size:13px;font-weight:bold;cursor:pointer;"
        >
          ₹${v.price}
        </button>
      `
    )
    .join("");
}

function renderWeightChips(productId, variants, activeIdx) {
  return variants
    .map(
      (v, idx) => `
        <button
          type="button"
          onclick="onPriceOrWeightSelect('${productId}', ${idx}, false)"
          style="padding:4px 9px;border-radius:14px;border:1px solid #2874f0;background:${
            idx === activeIdx ? "#2874f0" : "#f3f7ff"
          };color:${idx === activeIdx ? "#fff" : "#2874f0"};font-size:12px;font-weight:bold;cursor:pointer;"
        >
          ${v.weight || "Pack"}
        </button>
      `
    )
    .join("");
}

function onPriceOrWeightSelect(productId, variantIndex, fromPriceClick) {
  selectedProductVariants[productId] = variantIndex;
  const product = products.find((p) => String(p.id) === String(productId));
  if (!product) return;

  const { variants } = getActiveVariant(product);
  const priceRow = document.getElementById("priceRow_" + product.id);
  const weightRow = document.getElementById("weightRow_" + product.id);

  if (priceRow) {
    priceRow.innerHTML = renderPriceChips(product.id, variants, variantIndex);
  }
  if (weightRow) {
    const wasVisible = weightRow.style.display === "flex";
    weightRow.innerHTML = renderWeightChips(product.id, variants, variantIndex);
    if (fromPriceClick) {
      weightRow.style.display = wasVisible ? "none" : "flex";
    } else {
      weightRow.style.display = "flex";
    }
  }
}

window.onPriceOrWeightSelect = onPriceOrWeightSelect;

function displayProducts(list) {
  const grid = document.getElementById("productGrid");
  if (!grid) return;
  grid.innerHTML = "";

  if (!list || list.length === 0) {
    grid.innerHTML = "<p>Koi product nahi mila.</p>";
    return;
  }

  list.forEach((product) => {
    const card = document.createElement("div");
    card.className = "product-card";

    const { index: activeIdx, variants } = getActiveVariant(product);
    const safeImg =
      product.image && !String(product.image).includes("fakepath")
        ? product.image
        : "images/tea.jpg";

    card.innerHTML = `
      <img src="${safeImg}" alt="${product.name}" onerror="this.onerror=null;this.src='images/tea.jpg';">
      <div class="product-title">${product.name}</div>
      <div id="priceRow_${product.id}" style="display:flex;flex-wrap:wrap;justify-content:center;gap:5px;margin:6px 0 8px;">
        ${renderPriceChips(product.id, variants, activeIdx)}
      </div>
      <div id="weightRow_${product.id}" style="display:none;flex-wrap:wrap;justify-content:center;gap:6px;margin:2px 0 10px;">
        ${renderWeightChips(product.id, variants, activeIdx)}
      </div>
      <button type="button" class="add-cart-btn" onclick="addToCart('${product.id}')">ADD TO CART</button>
    `;
    grid.appendChild(card);
  });
}

function searchProducts() {
  const input = document.getElementById("searchInput");
  const q = (input ? input.value : "").trim().toLowerCase();
  if (!q) {
    displayProducts(products);
    return;
  }
  const filtered = products.filter(
    (p) =>
      String(p.name || "").toLowerCase().includes(q) ||
      String(p.weight || "").toLowerCase().includes(q)
  );
  displayProducts(filtered);
}

window.searchProducts = searchProducts;

function addToCart(id) {
  const product = products.find((p) => String(p.id) === String(id));
  if (!product) return;

  const { variant } = getActiveVariant(product);
  const chosenWeight = variant.weight || "";
  const chosenPrice = Number(variant.price) || 0;

  const existing = cart.find(
    (item) => String(item.id) === String(id) && (item.weight || "") === chosenWeight
  );

  if (existing) {
    existing.qty = (existing.qty || 1) + 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      weight: chosenWeight,
      price: chosenPrice,
      qty: 1
    });
  }

  saveCart();
  updateCartUI();
}

window.addToCart = addToCart;

function changeCartQty(index, delta) {
  if (!cart[index]) return;
  cart[index].qty = (cart[index].qty || 1) + delta;
  if (cart[index].qty <= 0) {
    cart.splice(index, 1);
  }
  saveCart();
  updateCartUI();
}

window.changeCartQty = changeCartQty;

function toggleCart() {
  const modal = document.getElementById("cartModal");
  if (!modal) return;
  modal.style.display = modal.style.display === "block" ? "none" : "block";
  updateCartUI();
}

window.toggleCart = toggleCart;

function updateCartUI() {
  const totalQty = cart.reduce((sum, item) => sum + (item.qty || 1), 0);
  const cartCountEl = document.getElementById("cartCount");
  if (cartCountEl) {
    cartCountEl.innerText = totalQty;
  }

  const cartItemsEl = document.getElementById("cartItems");
  const cartTotalEl = document.getElementById("cartTotal");
  if (!cartItemsEl || !cartTotalEl) return;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = "<p>Aapka cart khali hai.</p>";
    cartTotalEl.innerText = "0";
    return;
  }

  let total = 0;
  cartItemsEl.innerHTML = cart
    .map((item, idx) => {
      const lineTotal = (Number(item.price) || 0) * (item.qty || 1);
      total += lineTotal;
      return `
        <div class="cart-item">
          <div>
            <strong>${item.name}</strong>
            ${item.weight ? `<small> (${item.weight})</small>` : ""}
            <div>₹${item.price} × ${item.qty} = <strong>₹${lineTotal}</strong></div>
          </div>
          <div class="cart-qty-btns">
            <button type="button" onclick="changeCartQty(${idx}, -1)">-</button>
            <button type="button" onclick="changeCartQty(${idx}, 1)">+</button>
          </div>
        </div>
      `;
    })
    .join("");

  cartTotalEl.innerText = total;

  if (selectedOnlineMethod) {
    selectOnlineApp(selectedOnlineMethod, "refresh");
  }
}

function handlePaymentModeChange() {
  const modeEl = document.querySelector('input[name="paymentMethod"]:checked');
  const box = document.getElementById("onlinePayOptions");
  if (!box) return;

  if (modeEl && modeEl.value === "ONLINE") {
    box.style.display = "block";
    if (!selectedOnlineMethod) {
      selectOnlineApp("Google Pay", "gpay");
    }
  } else {
    box.style.display = "none";
    selectedOnlineMethod = "";
  }
}

window.handlePaymentModeChange = handlePaymentModeChange;

function selectOnlineApp(label, appKey) {
  selectedOnlineMethod = label;

  const upiId = (
    document.getElementById("storeUpiId")?.textContent ||
    "basantprasad7739@okhdfcbank"
  ).trim();
  const storeName = "MeraStore";
  const rawTotal = (document.getElementById("cartTotal")?.textContent || "").replace(/[^\d.]/g, "");
  const totalAmount = (parseFloat(rawTotal) || 1).toFixed(2);

  const query =
    `pa=${encodeURIComponent(upiId)}` +
    `&pn=${encodeURIComponent(storeName)}` +
    `&am=${encodeURIComponent(totalAmount)}` +
    `&cu=INR` +
    `&tn=${encodeURIComponent("MeraStore Order")}`;

  const upiUrl = `upi://pay?${query}`;
  const isAndroid = /Android/i.test(navigator.userAgent);

  const packages = {
    gpay: "com.google.android.apps.nbu.paisa.user",
    phonepe: "com.phonepe.app"
  };

  const targetUrl =
    isAndroid && packages[appKey]
      ? `intent://pay?${query}#Intent;scheme=upi;package=${packages[appKey]};S.browser_fallback_url=${encodeURIComponent(upiUrl)};end`
      : upiUrl;

  const linkEl = document.getElementById("upiIntentLink");
  if (linkEl) {
    linkEl.href = targetUrl;
    linkEl.textContent =
      appKey === "other"
        ? `Pay ₹${totalAmount} via UPI App`
        : `${label} se ₹${totalAmount} Pay Karein`;
  }

  window.location.href = targetUrl;
}

window.selectOnlineApp = selectOnlineApp;

async function placeOrder(event) {
  event.preventDefault();
  if (cart.length === 0) {
    alert("Pehle cart mein koi product add karein.");
    return;
  }

  const name = document.getElementById("custName").value.trim();
  const phone = document.getElementById("custPhone").value.trim();
  const address = document.getElementById("custAddress").value.trim();
  const modeEl = document.querySelector('input[name="paymentMethod"]:checked');
  const paymentMethod = modeEl ? modeEl.value : "COD";
  const total = cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (item.qty || 1), 0);
  const orderId = "ORD-" + Date.now();

  try {
    await addDoc(collection(db, "orders"), {
      orderId,
      customer: { name, phone, address },
      customerName: name,
      phone,
      address,
      items: cart.slice(),
      total,
      paymentMethod,
      onlineApp: paymentMethod === "ONLINE" ? (selectedOnlineMethod || "Online UPI") : "",
      status: "Pending",
      createdAt: Date.now(),
      date: new Date().toLocaleString()
    });

    cart = [];
    saveCart();
    updateCartUI();
    toggleCart();
    alert("Aapka order successfully place ho gaya hai! ID: " + orderId);
  } catch (err) {
    console.error("Order save error:", err);
    alert("Order save nahi ho paya: " + err.message);
  }
}
window.placeOrder = placeOrder;

function updateHeaderAuthUI() {
  const loginLink = document.getElementById("loginLink");
  if (!loginLink) return;

  let activeUser = null;
  try {
    activeUser = JSON.parse(localStorage.getItem("activeStoreUser"));
  } catch (e) {}

  if (activeUser && (activeUser.name || activeUser.email || activeUser.phone)) {
    loginLink.innerText = activeUser.name || "Account";
  } else {
    loginLink.innerText = "Login";
  }
}

function listenToLiveProducts() {
  const productsCol = collection(db, "products");
  onSnapshot(
    productsCol,
    (snap) => {
      hasLoadedFirestoreOnce = true;
      const liveList = snap.docs.map((d) => ({
        id: d.id,
        ...d.data()
      }));
      liveList.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      products = liveList;
      searchProducts();
    },
    (err) => {
      console.error("Firestore live sync error:", err);
      if (!hasLoadedFirestoreOnce) {
        products = defaultProducts.slice();
        displayProducts(products);
      }
    }
  );
}

document.addEventListener("DOMContentLoaded", function () {
  cart = loadStoredCart();
  displayProducts(products);
  updateCartUI();
  updateHeaderAuthUI();
  listenToLiveProducts();

  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", searchProducts);
  }
});


function openTab(tabName) {
    const catSec = document.getElementById("category-section");
    const accSec = document.getElementById("account-section");
    const btnCat = document.getElementById("btn-category");
    const btnAcc = document.getElementById("btn-account");

    if (!catSec || !accSec || !btnCat || !btnAcc) return;

    if (tabName === "category") {
        catSec.style.display = "grid";
        accSec.style.display = "none";
        btnCat.classList.add("active");
        btnAcc.classList.remove("active");
        catSec.scrollIntoView({ behavior: "smooth" });
    } else {
        catSec.style.display = "none";
        accSec.style.display = "block";
        btnAcc.classList.add("active");
        btnCat.classList.remove("active");
        accSec.scrollIntoView({ behavior: "smooth" });
    }
}

window.openTab = openTab;