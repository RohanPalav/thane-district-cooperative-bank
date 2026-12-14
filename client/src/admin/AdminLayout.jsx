import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, FilePenLine, ClipboardCheck, MessageSquareText, Users, KeyRound, ScrollText, Bell, UserRound, LogOut, Menu, X } from "lucide-react";
import { api } from "../services/apiClient";
import { useAuth } from "./auth";
import SignInPopups from "./components/SignInPopups";

const links = [
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/content-management", label: "Website content", icon: FilePenLine, content: true },
  { to: "/admin/approvals", label: "Approvals and history", icon: ClipboardCheck, content: true },
  { to: "/admin/enquiries", label: "Enquiries", icon: MessageSquareText, any: ["enquiries.view", "enquiries.manage"] },
  { to: "/admin/administrators", label: "Administrators", icon: Users, any: ["admins.view", "admins.manage"] },
  { to: "/admin/roles", label: "Roles and permissions", icon: KeyRound, any: ["roles.manage"] },
  { to: "/admin/audit-logs", label: "Audit logs", icon: ScrollText, any: ["audit.view"] },
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
  { to: "/admin/my-profile", label: "My profile", icon: UserRound },
];

export default function AdminLayout() {
  const { user, can, canContent, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  const refreshUnread = useCallback(() => {
    if (user.admin.mustChangePassword) return;
    api("/notifications/unread-count", { background: true }).then((r) => setUnread(r.data.count)).catch(() => {});
  }, [user.admin.mustChangePassword]);

  useEffect(() => {
    refreshUnread();
    const timer = setInterval(refreshUnread, 45_000);
    window.addEventListener("tdcc-notifications-changed", refreshUnread);
    return () => {
      clearInterval(timer);
      window.removeEventListener("tdcc-notifications-changed", refreshUnread);
    };
  }, [refreshUnread, location.pathname]);

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    document.title = "Administration · TDCC Bank";
  }, []);

  const visible = links.filter((l) => (l.content ? canContent : !l.any || can(...l.any)));
  const section = visible.find((l) => location.pathname.startsWith(l.to));

  const signOut = async () => {
    await logout();
    navigate("/admin/login", { replace: true });
  };

  return (
    <div className="adm lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      {open && <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-[#0d2442]/50 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`adm-sidebar fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col overflow-y-auto p-4 transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full lg:visible max-lg:invisible"}`}>
        <div className="relative mb-6 px-2 pt-2 text-center">
          <img src="/tdcc-bank-logo.png" alt="" className="mx-auto h-20 w-auto" />
          <p className="mt-3 leading-snug text-white">
            <span className="block text-base font-bold">Thane District</span>
            <span className="block text-[12px] text-white/80">Central Co-operative Bank Ltd.</span>
          </p>
          <button type="button" className="absolute right-0 top-0 text-white lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X /></button>
        </div>
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">Administration</p>
        <nav aria-label="Administration" className="flex flex-col gap-1">
          {visible.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className="adm-nav-link"><Icon size={18} strokeWidth={1.8} /> {label}</NavLink>
          ))}
        </nav>
        <div className="mt-auto pt-6">
          <button type="button" onClick={signOut} className="adm-signout w-full"><LogOut size={17} /> Sign out</button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[#e3e9ee] bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <button type="button" className="rounded-lg p-2 text-[#173e70] lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <nav aria-label="Breadcrumb" className="min-w-0 truncate text-[13px] text-[#5f6b73]">
            <Link to="/admin/dashboard" className="hover:text-[#25845d]">Home</Link>
            {section && <> / <Link to={section.to} className="font-semibold text-[#173e70]">{section.label}</Link></>}
          </nav>
          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            <Link to="/admin/notifications" className="relative rounded-full p-2 text-[#173e70] hover:bg-[#eef5f1]" aria-label={`Notifications, ${unread} unread`}>
              <Bell size={20} />
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-[#b42318] px-1 text-center text-[10px] font-bold leading-[18px] text-white">{unread > 99 ? "99+" : unread}</span>}
            </Link>
            <Link to="/admin/my-profile" className="hidden text-right leading-tight sm:block">
              <span className="block text-[13px] font-semibold text-[#173e70]">{user.admin.name}</span>
              <span className="block text-[11px] text-[#5f6b73]">{user.admin.isSuperAdmin ? "Super Administrator" : user.roles.join(", ") || "Administrator"}</span>
            </Link>
          </div>
        </header>
        <main className="adm-enter mx-auto max-w-[1240px] p-4 sm:p-6 lg:p-8" key={location.pathname}>
          <Outlet />
        </main>
        <SignInPopups />
      </div>
    </div>
  );
}
