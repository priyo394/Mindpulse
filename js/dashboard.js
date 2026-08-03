import { auth, db } from "./firebase-config.js";







import {







    doc,







    getDoc,







    setDoc,







    updateDoc,







    collection,







    getDocs,







    addDoc,







    onSnapshot,







    query,







    orderBy,







    limit







} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";







import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";







import { getSharedNotifications, subscribeSharedNotifications } from "./shared-state.js";















let currentUser = null;















function toDate(value) {







    if (!value) return null;







    if (typeof value.toDate === "function") return value.toDate();







    if (value instanceof Date) return value;







    return new Date(value);







}















function formatDate(value) {







    const date = toDate(value);







    if (!date) return "N/A";







    return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });







}















function isSameDay(first, second) {







    if (!first || !second) return false;







    return first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth() && first.getDate() === second.getDate();







}















function calculateWellnessScore(checkin) {







    const mood = Number(checkin.mood || checkin.moodScore || checkin.moodValue || 0);







    const stress = Number(checkin.stress || checkin.stressLevel || checkin.stressValue || 0);







    const sleep = Number(checkin.sleepHours || checkin.sleep || checkin.hoursSleep || 0);















    const moodScore = mood > 0 ? Math.min(40, (mood / 5) * 40) : 0;







    const stressScore = stress > 0 ? Math.max(0, 40 - stress * 4) : 0;







    const sleepScore = sleep > 0 ? Math.min(20, sleep * 4) : 0;















    return Math.round(moodScore + stressScore + sleepScore);







}















function setText(id, value) {







    const el = document.getElementById(id);







    if (el) el.textContent = value;







}















async function ensureUserProfile(user) {







    const userDocRef = doc(db, "users", user.uid);







    const userDoc = await getDoc(userDocRef);















    const fallbackName = user.displayName || user.email?.split("@")[0] || "User";















    if (userDoc.exists()) {







        const userData = userDoc.data();







        const nextName = userData.name === "User" || !userData.name ? fallbackName : userData.name;







        await updateDoc(userDocRef, {







            name: nextName,







            email: user.email,







            lastActive: new Date()







        }, { merge: true });







    } else {







        await setDoc(userDocRef, {







            name: fallbackName,







            email: user.email,







            role: "user",







            createdAt: new Date(),







            lastActive: new Date()







        });







    }







}















async function loadDashboardData(user) {







    setText("display-mood", "No data yet");







    setText("display-stress", "No data yet");







    setText("display-sleep", "No data yet");







    setText("display-score", "--");















    const checkinsSnapshot = await getDocs(collection(db, "checkins"));







    const userCheckins = checkinsSnapshot.docs







        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))







        .filter((item) => item.userId === user.uid)







        .sort((a, b) => {







            const da = toDate(a.createdAt) || new Date(0);







            const dbDate = toDate(b.createdAt) || new Date(0);







            return dbDate - da;







        });















    const latestCheckin = userCheckins[0];







    const today = new Date();







    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());







    const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);







    const todaysCheckin = userCheckins.find((item) => {







        const createdAt = toDate(item.createdAt);







        return createdAt && createdAt >= startOfToday && createdAt < endOfToday;







    });















    if (latestCheckin) {







        setText("display-mood", latestCheckin.mood || "Recorded");







        setText("display-stress", latestCheckin.stress || latestCheckin.stressLevel || "Recorded");







        setText("display-sleep", latestCheckin.sleepHours || latestCheckin.sleep || "Recorded");







        setText("display-score", `${calculateWellnessScore(latestCheckin)}/100`);







    }















    const statusTitle = document.querySelector(".status-title");







    const statusDesc = document.querySelector(".status-desc");







    const statusButton = document.querySelector(".blue-btn");







    if (todaysCheckin) {







        if (statusTitle) statusTitle.textContent = "Today's check-in complete";







        if (statusDesc) statusDesc.textContent = `You logged ${todaysCheckin.mood || "your mood"} with ${todaysCheckin.stress || todaysCheckin.stressLevel || "balanced stress"}.`;







        if (statusButton) statusButton.textContent = "Update Check-In";







    } else {







        if (statusTitle) statusTitle.textContent = "No check-in today";







        if (statusDesc) statusDesc.textContent = "Start your daily check-in to track your wellness.";







        if (statusButton) statusButton.textContent = "Start Check-In";







    }















    const journalsSnapshot = await getDocs(collection(db, "journals"));







    const userJournals = journalsSnapshot.docs







        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))







        .filter((item) => item.userId === user.uid)







        .sort((a, b) => {







            const da = toDate(a.createdAt) || new Date(0);







            const dbDate = toDate(b.createdAt) || new Date(0);







            return dbDate - da;







        });















    const journalBox = document.querySelector(".journal-box");







    const emptyState = journalBox?.querySelector(".empty-journal-area");







    if (emptyState) {







        if (userJournals.length === 0) {







            emptyState.style.display = "block";







            emptyState.innerHTML = `







                <p class="j-title">No journal entries yet</p>







                <p class="j-desc">Start writing your thoughts and feelings.</p>







                <a href="journal.html" class="outline-btn"><i class="fa-solid fa-pen"></i> Write Journal</a>







            `;







        } else {







            emptyState.style.display = "block";







            emptyState.innerHTML = userJournals.slice(0, 3).map((entry) => `







                <div style="text-align:left; margin-bottom:10px; border-left:3px solid #4f46e5; padding-left:10px;">







                    <p style="margin:0; font-weight:600;">${entry.title || "Journal Entry"}</p>







                    <p style="margin:4px 0 0; color:#64748b; font-size:0.95rem;">${(entry.content || "No content").slice(0, 100)}${(entry.content || "").length > 100 ? "..." : ""}</p>







                    <small style="color:#94a3b8;">${formatDate(entry.createdAt)}</small>







                </div>







            `).join("");







        }







    }







}















function showNotifications(items = []) {







    const existing = document.getElementById("notification-panel");







    if (existing) {







        existing.remove();







        return;







    }















    const panel = document.createElement("div");







    panel.id = "notification-panel";







    panel.style.position = "fixed";







    panel.style.top = "70px";







    panel.style.right = "20px";







    panel.style.width = "320px";







    panel.style.background = "white";







    panel.style.borderRadius = "16px";







    panel.style.boxShadow = "0 18px 40px rgba(15,23,42,0.15)";







    panel.style.padding = "16px";







    panel.style.zIndex = "10000";







    const content = items.length







        ? items.map((item) => `<div style="padding:10px; border-radius:10px; background:#f8fafc; margin-bottom:8px;"><strong>${item.title || 'Reminder'}</strong><div style="font-size:.9rem; color:#64748b; margin-top:4px;">${item.message || ''}</div></div>`).join("")







        : '<div style="padding:10px; border-radius:10px; background:#f8fafc;">No notifications yet.</div>';















    panel.innerHTML = `<h4 style="margin-top:0;">Notifications</h4><div style="display:grid; gap:10px;">${content}</div>`;







    document.body.appendChild(panel);







}















async function loadNotifications(userId) {







    const renderItems = (items) => {







        const filtered = (items || [])







            .filter((item) => !item.userId || item.userId === userId || item.userId === "all")







            .slice(0, 5);







        const badge = document.getElementById("notif-badge");







        if (badge) badge.textContent = filtered.length;







        const panel = document.getElementById("notification-panel");







        if (panel) {







            panel.remove();







        }







        if (document.getElementById("notification-btn")) {







            const btn = document.getElementById("notification-btn");







            btn.onclick = () => showNotifications(filtered);







        }







    };















    try {







        const q = query(collection(db, "notifications"), orderBy("createdAt", "desc"), limit(5));







        onSnapshot(q, (snapshot) => {







            const items = snapshot.docs







                .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));







            const localItems = getSharedNotifications();







            renderItems([...localItems, ...items]);







        }, () => {







            renderItems(getSharedNotifications());







        });







    } catch (error) {







        renderItems(getSharedNotifications());







    }















    subscribeSharedNotifications((items) => {







        renderItems(items);







    });







}















function openCheckinModal() {







    const existingModal = document.getElementById("quick-checkin-modal");







    if (existingModal) {







        existingModal.remove();







    }















    const modal = document.createElement("div");







    modal.id = "quick-checkin-modal";







    modal.style.position = "fixed";







    modal.style.inset = "0";







    modal.style.background = "rgba(15, 23, 42, 0.6)";







    modal.style.display = "flex";







    modal.style.alignItems = "center";







    modal.style.justifyContent = "center";







    modal.style.zIndex = "9999";















    modal.innerHTML = `







        <div style="background:white; width:min(90vw, 460px); border-radius:16px; padding:24px; box-shadow:0 20px 45px rgba(0,0,0,.24);">







            <h3 style="margin-top:0;">Quick Check-In</h3>







            <p style="margin-top:-6px; color:#64748b;">Log today’s mood, stress, sleep, and note.</p>







            <form id="quick-checkin-form">







                <label style="display:block; margin-bottom:8px; font-weight:600;">Mood</label>







                <select id="checkin-mood" style="width:100%; padding:10px; margin-bottom:12px; border-radius:8px; border:1px solid #cbd5e1;">







                    <option value="Great">Great</option>







                    <option value="Good">Good</option>







                    <option value="Okay">Okay</option>







                    <option value="Low">Low</option>







                </select>















                <label style="display:block; margin-bottom:8px; font-weight:600;">Stress Level</label>







                <input id="checkin-stress" type="number" min="1" max="10" value="4" style="width:100%; padding:10px; margin-bottom:12px; border-radius:8px; border:1px solid #cbd5e1;" />















                <label style="display:block; margin-bottom:8px; font-weight:600;">Sleep Hours</label>







                <input id="checkin-sleep" type="number" min="0" max="12" step="0.5" value="7" style="width:100%; padding:10px; margin-bottom:12px; border-radius:8px; border:1px solid #cbd5e1;" />















                <label style="display:block; margin-bottom:8px; font-weight:600;">Note</label>







                <textarea id="checkin-note" rows="3" style="width:100%; padding:10px; margin-bottom:14px; border-radius:8px; border:1px solid #cbd5e1;"></textarea>















                <div style="display:flex; justify-content:flex-end; gap:10px;">







                    <button type="button" id="cancel-checkin" style="padding:10px 14px; border:none; border-radius:8px; background:#e2e8f0; cursor:pointer;">Cancel</button>







                    <button type="submit" style="padding:10px 14px; border:none; border-radius:8px; background:#4f46e5; color:white; cursor:pointer;">Save</button>







                </div>







            </form>







        </div>







    `;















    document.body.appendChild(modal);















    document.getElementById("cancel-checkin").addEventListener("click", () => modal.remove());







    document.getElementById("quick-checkin-form").addEventListener("submit", async (event) => {







        event.preventDefault();







        if (!currentUser) return;















        const mood = document.getElementById("checkin-mood").value;







        const stress = document.getElementById("checkin-stress").value;







        const sleepHours = document.getElementById("checkin-sleep").value;







        const note = document.getElementById("checkin-note").value;















        await addDoc(collection(db, "checkins"), {







            userId: currentUser.uid,







            mood,







            stress,







            sleepHours,







            note,







            createdAt: new Date()







        });















        modal.remove();







        await loadDashboardData(currentUser);







    });







}















// ড্যাশবোর্ডে ইউজার অথেন্টিকেশন, ইমেইল, ইনিশিয়াল এবং নাম অটো-আপডেট লজিক







onAuthStateChanged(auth, async (user) => {







    if (user) {







        currentUser = user;















        const emailElement = document.getElementById("user-email");







        if (emailElement) emailElement.textContent = user.email;















        const userInitialElement = document.getElementById("user-initial");







        if (userInitialElement && user.email) {







            const firstLetter = user.email.charAt(0).toUpperCase();







            userInitialElement.textContent = firstLetter;







        }















        const welcomeHeader = document.querySelector(".header-text h1");







        if (welcomeHeader && user.email) {







            const userName = user.email.split("@")[0];







            welcomeHeader.innerHTML = `Welcome back, ${userName}! 👋`;







        }















        await ensureUserProfile(user);







        await loadDashboardData(user);







        await loadNotifications(user.uid);







    } else {







        window.location.href = "login.html";







    }







});















const logoutBtn = document.getElementById("logout-btn");







if (logoutBtn) {







    logoutBtn.addEventListener("click", async () => {







        try {







            await signOut(auth);







            window.location.href = "login.html";







        } catch (error) {







            console.error("Logout Error: ", error);







        }







    });







}















const notificationBtn = document.getElementById("notification-btn");







if (notificationBtn) {







    notificationBtn.addEventListener("click", showNotifications);







}















const dailyTipText = document.getElementById("daily-tip-text");







if (dailyTipText) {







    const tips = [







        "Take 5 minutes today to practice deep breathing. Inhale for 4 seconds, hold for 4 seconds, and exhale for 6 seconds.",







        "A short walk outside can refresh your mood and energy.",







        "Write one sentence in your journal before bed to clear your mind."







    ];







    dailyTipText.textContent = tips[Math.floor(Math.random() * tips.length)];







}















const checkinLinks = document.querySelectorAll('a[href="checkin.html"]');







checkinLinks.forEach((link) => {







    link.addEventListener("click", (event) => {







        event.preventDefault();







        openCheckinModal();







    });

   







}); 

