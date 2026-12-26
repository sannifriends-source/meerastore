import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCGzSQjuw7UNwK557sgqLelAhJ7biBwXfg",
  authDomain: "meera-general-store.firebaseapp.com",
  projectId: "meera-general-store",
  storageBucket: "meera-general-store.firebasestorage.app",
  messagingSenderId: "173138183762",
  appId: "1:173138183762:web:b5c5f296f5acaf2b68818b"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);