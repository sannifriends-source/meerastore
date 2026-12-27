import { db } from "./firebase-config.js";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const ADMIN_PASS = "980200";
const productsCol = collection(db, "products");

const defaultAdminProducts = [
  {
    name: "Dalmia Gold Premium CTC Tea",
    weight: "50g, 100g, 250g, 1kg",
    price: "10, 20, 70, 190",
    image: "images/tea.jpg"
  },
  {
    name: "Guide Detergent Powder",
    weight: "500g, 1kg",
    price: "45, 85",
    image: "images/detergent.jpg"
  }
];

let adminProducts = [];
let selectedImageData = "";
let editingDocId = null;

function isAdminAuthorized() {
  return sessionStorage.getItem("isAdminLoggedIn") === "true";
}

function showAdminUI(unlocked) {
  const lockBox = document.getElementById("adminLockBox");
  const panelContent = document.getElementById("adminPanelContent");
  const logoutBtn = document.getElementById("logoutAdminBtn");

  if (lockBox) lockBox.style.display = unlocked ? "none" : "block";
  if (panelContent) panelContent.style.display = unlocked ? "block" : "none";
  if (logoutBtn) logoutBtn.style.display = unlocked ? "inline-block" : "none";
}

function lockAdmin() {
  sessionStorage.removeItem("isAdminLoggedIn");
  const passInput = document.getElementById("adminPass");
  if (passInput) passInput.value = "";
  showAdminUI(false);
}

window.lockAdmin = lockAdmin;

function compressImageToDataUrl(file, maxWidth = 600, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function fetchAdminProducts() {
  try {
    const snap = await getDocs(productsCol);
    adminProducts = snap.docs.map((d) => ({
      docId: d.id,
      ...d.data()
    }));
    adminProducts.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    renderAdminList();
  } catch (err) {
    console.error("Admin products load error:", err);
  }
}

const loginForm = document.getElementById("adminLoginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const enteredPass = document.getElementById("adminPass").value;

    if (enteredPass === ADMIN_PASS) {
      sessionStorage.setItem("isAdminLoggedIn", "true");
      showAdminUI(true);
      await fetchAdminProducts();
    } else {
      alert("Wrong password.");
    }
  });
}

const photoInput = document.getElementById("prodPhoto");
if (photoInput) {
  photoInput.addEventListener("change", async function () {
    const file = this.files[0];
    const preview = document.getElementById("photoPreview");

    if (!file) {
      selectedImageData = "";
      if (!editingDocId && preview) preview.style.display = "none";
      return;
    }

    try {
      selectedImageData = await compressImageToDataUrl(file);
      if (preview) {
        preview.src = selectedImageData;
        preview.style.display = "block";
      }
    } catch (err) {
      alert("Photo load nahi ho saki.");
    }
  });
}

function startEditProduct(docId) {
  const item = adminProducts.find((p) => p.docId === docId);
  if (!item) return;

  editingDocId = docId;

  const nameInput = document.getElementById("prodName");
  const weightInput = document.getElementById("prodWeight");
  const priceInput = document.getElementById("prodPrice");
  const photoEl = document.getElementById("prodPhoto");
  const preview = document.getElementById("photoPreview");
  const submitBtn = document.querySelector('#productForm button[type="submit"]');

  if (nameInput) nameInput.value = item.name || "";
  if (weightInput) weightInput.value = item.weight || "";
  if (priceInput) priceInput.value = item.price || "";

  // Edit mode mein purani photo wahi rahegi (input disabled)
  if (photoEl) {
    photoEl.value = "";
    photoEl.disabled = true;
  }
  selectedImageData = item.image || "images/tea.jpg";
  if (preview) {
    preview.src = selectedImageData;
    preview.style.display = "block";
  }

  if (submitBtn) submitBtn.innerText = "Update Weight/Price";

  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.startEditProduct = startEditProduct;

function resetProductFormState() {
  const form = document.getElementById("productForm");
  if (form) form.reset();

  editingDocId = null;
  selectedImageData = "";

  const photoEl = document.getElementById("prodPhoto");
  if (photoEl) photoEl.disabled = false;

  const preview = document.getElementById("photoPreview");
  if (preview) {
    preview.src = "";
    preview.style.display = "none";
  }

  const submitBtn = document.querySelector('#productForm button[type="submit"]');
  if (submitBtn) submitBtn.innerText = "Save Product";
}

function renderAdminList() {
  const listEl = document.getElementById("adminProductList");
  const badgeEl = document.getElementById("productCountBadge");
  if (!listEl) return;

  if (badgeEl) {
    badgeEl.innerText =
      adminProducts.length + (adminProducts.length === 1 ? " item" : " items");
  }
  listEl.innerHTML = "";

  if (adminProducts.length === 0) {
    listEl.innerHTML = "<p>Abhi koi product list mein nahi hai.</p>";
    return;
  }

  adminProducts.forEach((item) => {
    const safeImg = item.image || "images/tea.jpg";
    listEl.innerHTML += `
      <div class="admin-item">
        <div class="admin-item-left">
          <img src="${safeImg}" alt="${item.name}" class="admin-thumb" onerror="this.onerror=null;this.src='images/tea.jpg';">
          <div>
            <strong>${item.name}</strong>
            <span class="badge-weight">${item.weight || "Standard"}</span><br>
            <span class="badge-price">₹${item.price}</span>
          </div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="sec-btn" onclick="startEditProduct('${item.docId}')">Edit</button>
          <button type="button" class="del-btn" onclick="deleteProduct('${item.docId}')">Delete</button>
        </div>
      </div>
    `;
  });
}

const productForm = document.getElementById("productForm");
if (productForm) {
  productForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    if (!isAdminAuthorized()) {
      alert("Sirf admin hi product add/update kar sakta hai.");
      return;
    }

    const name = document.getElementById("prodName").value.trim();
    const weight = document.getElementById("prodWeight").value.trim();
    const price = document.getElementById("prodPrice").value.trim();

    if (!name) {
      alert("Kripya product ka naam likhein.");
      return;
    }

    try {
      if (editingDocId) {
        // Edit mode: image wahi rahegi, sirf name/weight/price update hoga
        await updateDoc(doc(db, "products", editingDocId), {
          name,
          weight: weight || "500g, 1kg",
          price: price || "50, 95"
        });
        alert("Product update ho gaya (image wahi rahi)!");
      } else {
        await addDoc(productsCol, {
          name,
          weight: weight || "500g, 1kg",
          price: price || "50, 95",
          image: selectedImageData || "images/tea.jpg",
          createdAt: Date.now()
        });
        alert("Product database mein save ho gaya! Ab sabke mobile par dikhega.");
      }

      resetProductFormState();
      await fetchAdminProducts();
    } catch (err) {
      alert("Product save/update karne mein error aaya: " + err.message);
    }
  });
}
async function deleteProduct(docId) {
  if (!isAdminAuthorized()) {
    alert("Sirf admin hi product delete kar sakta hai.");
    return;
  }

  const ok = confirm("Kya aap is product ko delete karna chahte hain? (Yes / No)");
  if (!ok) return;

  try {
    await deleteDoc(doc(db, "products", docId));
    if (editingDocId === docId) {
      resetProductFormState();
    }
    await fetchAdminProducts();
  } catch (err) {
    alert("Product delete karne mein error aaya: " + err.message);
  }
}

window.deleteProduct = deleteProduct;


async function resetDefaultProducts() {
  if (!isAdminAuthorized()) {
    alert("Sirf admin hi reset kar sakta hai.");
    return;
  }

  try {
    const snap = await getDocs(productsCol);
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    defaultAdminProducts.forEach((p, i) => {
      const newRef = doc(productsCol);
      batch.set(newRef, { ...p, createdAt: Date.now() + i });
    });
    await batch.commit();

    resetProductFormState();
    await fetchAdminProducts();
    alert("Default products database mein set ho gaye hain.");
  } catch (err) {
    alert("Reset karne mein error aaya: " + err.message);
  }
}

window.resetDefaultProducts = resetDefaultProducts;

showAdminUI(isAdminAuthorized());
if (isAdminAuthorized()) {
  fetchAdminProducts();
}