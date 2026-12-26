import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCGzSQjuw7UNwK557sgqLelAhJ7biBwXfg",
  authDomain: "meera-general-store.firebaseapp.com",
  projectId: "meera-general-store",
  storageBucket: "meera-general-store.firebasestorage.app",
  messagingSenderId: "173138183762",
  appId: "1:173138183762:web:b5c5f296f5acaf2b68818b"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

function saveActiveUser(userObj) {
  localStorage.setItem("activeStoreUser", JSON.stringify(userObj));
}

function getFriendlyAuthError(err) {
  const code = err?.code || "";
  if (code === "auth/email-already-in-use") {
    return "Yeh email pehle se register hai. Kripya login karein.";
  }
  if (code === "auth/invalid-email") {
    return "Email address sahi nahi hai.";
  }
  if (code === "auth/weak-password") {
    return "Password kam se kam 6 characters ka rakhein.";
  }
  if (code === "auth/user-not-found" || code === "auth/wrong-password" || code === "auth/invalid-credential") {
    return "Email ya password galat hai.";
  }
  return err?.message || "Authentication mein error aaya.";
}

const signupForm = document.getElementById("signupForm");
if (signupForm) {
  signupForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;

    if (!name) {
      alert("Kripya apna naam likhein.");
      return;
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });

      saveActiveUser({
        uid: cred.user.uid,
        name: name,
        email: cred.user.email || email
      });

      alert("Account successfully ban gaya!");
      window.location.href = "index.html";
    } catch (err) {
      alert(getFriendlyAuthError(err));
    }
  });
}

const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const fallbackName = cred.user.displayName || email.split("@")[0] || "Account";

      saveActiveUser({
        uid: cred.user.uid,
        name: fallbackName,
        email: cred.user.email || email
      });

      alert("Login safal raha!");
      window.location.href = "index.html";
    } catch (err) {
      alert(getFriendlyAuthError(err));
    }
  });
}