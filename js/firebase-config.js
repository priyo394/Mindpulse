// Import the functions you need from the Firebase CDN modules
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
// নতুন: Firestore ইমপোর্ট করা হলো
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyC6F2fc_o-JZqgEgxZDK_LIxIPMMmFqkt8",
  authDomain: "mindpulse-292e6.firebaseapp.com",
  projectId: "mindpulse-292e6",
  storageBucket: "mindpulse-292e6.firebasestorage.app",
  messagingSenderId: "526043604945",
  appId: "1:526043604945:web:ad6a40ad36bf65bb4fa2f0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
// নতুন: Firestore ইনিশিয়ালাইজ ও এক্সপোর্ট করা হলো
export const db = getFirestore(app);