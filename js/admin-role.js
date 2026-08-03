export function isAdminUser(user = {}, userData = {}) {
    if (!user) return false;

    const email = String(user.email || userData?.email || "").toLowerCase();
    const role = String(userData?.role || user?.role || "").toLowerCase();
    const name = String(user.displayName || userData?.name || "").toLowerCase();

    const explicitAdmin = role === "admin" || userData?.isAdmin === true || user?.isAdmin === true;
    const emailMatchesAdmin = email === "admin@mindpulse.com" || email.endsWith("@admin.com") || email.includes("admin");
    const nameMatchesAdmin = name.includes("admin");

    return explicitAdmin || emailMatchesAdmin || nameMatchesAdmin;
}
