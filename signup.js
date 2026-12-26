document.getElementById("signupForm").addEventListener("submit", function (e) {
  e.preventDefault();

  const userData = {
    name: document.getElementById("sName").value.trim(),
    phone: document.getElementById("sPhone").value.trim(),
    email: document.getElementById("sEmail").value.trim(),
    address: document.getElementById("sAddress").value.trim()
  };

  localStorage.setItem("activeStoreUser", JSON.stringify(userData));
  window.location.href = "index.html";
});