import { auth, db } from "./firebase-config.js";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    GoogleAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, setDoc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// টোস্ট মেসেজ দেখানোর ফাংশন
function showToast(message, type = 'success') {
    const existingToast = document.querySelector('.custom-toast');
    if (existingToast) {
        existingToast.remove();
    }

    const toast = document.createElement('div');
    toast.className = `custom-toast ${type}`;

    const icon = type === 'success'
        ? '<i class="fa-solid fa-circle-check"></i>'
        : '<i class="fa-solid fa-circle-exclamation"></i>';

    toast.innerHTML = `${icon} <span>${message}</span>`;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// ইউজার রিডাইরেক্ট করার ফাংশন
async function redirectUser(user) {
    try {
        const userDocRef = doc(db, "users", user.uid);
        const userDoc = await getDoc(userDocRef);

        // আপনার আসল জিমেইল অ্যাড্রেসটি এখানে বসিয়ে দিন
        const adminEmail = "your-admin-email@gmail.com"; 

        if (userDoc.exists()) {
            const userData = userDoc.data();
            
            await updateDoc(userDocRef, {
                name: userData.name || user.displayName || "User",
                email: user.email,
                lastActive: new Date()
            }, { merge: true });

            if (user.email === adminEmail || userData.role === "admin") {
                await updateDoc(userDocRef, { role: "admin" }, { merge: true });
                window.location.href = "admin-dashboard.html";
            } else {
                window.location.href = "dashboard.html";
            }
        } else {
            const isadmin = (user.email === adminEmail);
            await setDoc(userDocRef, {
                name: user.displayName || "User",
                email: user.email,
                role: isadmin ? "admin" : "user",
                createdAt: new Date(),
                lastActive: new Date()
            });

            if (isadmin) {
                window.location.href = "admin-dashboard.html";
            } else {
                window.location.href = "dashboard.html";
            }
        }
    } catch (error) {
        console.error("Redirect Error: ", error);
        window.location.href = "dashboard.html";
    }
}

// ১. রেজিস্ট্রেশন ফর্ম হ্যান্ডলার
const registerForm = document.getElementById('register-form');
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = document.getElementById('reg-name').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        const submitBtn = document.querySelector('.auth-btn');

        try {
            submitBtn.textContent = 'Registering...';
            submitBtn.disabled = true;

            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            await setDoc(doc(db, "users", user.uid), {
                name: name,
                email: email,
                role: "user",
                createdAt: new Date(),
                lastActive: new Date()
            });

            await signOut(auth);
            showToast("Registration Successful! Please log in.", "success");

            setTimeout(() => {
                window.location.href = "login.html";
            }, 1500);

        } catch (error) {
            showToast(error.message, "error");
            submitBtn.textContent = 'Register Now';
            submitBtn.disabled = false;
        }
    });
}

// ২. লগইন ফর্ম হ্যান্ডলার
const loginForm = document.getElementById('login-form');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        const submitBtn = document.querySelector('.auth-btn');

        try {
            submitBtn.textContent = 'Logging in...';
            submitBtn.disabled = true;

            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            showToast("Login Successful! Welcome back.", "success");

            setTimeout(() => {
                redirectUser(userCredential.user);
            }, 1000);

        } catch (error) {
            showToast("Login Failed: " + error.message, "error");
            submitBtn.textContent = 'Log In';
            submitBtn.disabled = false;
        }
    });
}

// ৩. গুগল লগইন হ্যান্ডলার
const googleProvider = new GoogleAuthProvider();
const googleLoginBtn = document.getElementById('google-login-btn');

if (googleLoginBtn) {
    googleLoginBtn.addEventListener('click', async () => {
        try {
            googleLoginBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading...';
            googleLoginBtn.disabled = true;

            const result = await signInWithPopup(auth, googleProvider);
            const user = result.user;

            showToast("Google Login Successful! 🎉", "success");

            setTimeout(() => {
                redirectUser(user);
            }, 1000);

        } catch (error) {
            showToast("Google Sign-In Failed: " + error.message, "error");
            googleLoginBtn.innerHTML = '<i class="fa-brands fa-google"></i> Continue with Google';
            googleLoginBtn.disabled = false;
        }
    });
}