import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import AdminLayout from "./AdminLayout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ContentManagement from "./pages/ContentManagement";
import ContentItem from "./pages/ContentItem";
import Approvals from "./pages/Approvals";
import { EnquiryList, EnquiryDetail } from "./pages/Enquiries";
import Administrators from "./pages/Administrators";
import Roles from "./pages/Roles";
import AuditLogs from "./pages/AuditLogs";
import { NotificationList, NotificationDetail } from "./pages/Notifications";
import Profile from "./pages/Profile";
import "./admin.css";

function Protected({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === undefined) return <div className="adm grid place-items-center" role="status">Loading…</div>;
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (user.admin.mustChangePassword && location.pathname !== "/admin/my-profile") return <Navigate to="/admin/my-profile" replace />;
  return children;
}

/** Keeps a typed URL from opening a page the administrator has no permission for. */
function Require({ permissions, content, children }) {
  const { can, canContent } = useAuth();
  const allowed = content ? canContent : can(...permissions);
  if (allowed) return children;
  return (
    <div className="adm-card p-10 text-center">
      <h1 className="text-xl font-bold">You do not have access to this page</h1>
      <p className="mt-2 text-[#5f6b73]">Ask a Super Administrator if you need it for your work.</p>
    </div>
  );
}

export default function AdminApp() {
  const guard = (element, ...permissions) => <Require permissions={permissions}>{element}</Require>;
  const content = (element) => <Require content>{element}</Require>;
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<Login />} />
        <Route element={<Protected><AdminLayout /></Protected>}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="content-management" element={content(<ContentManagement />)} />
          <Route path="content-management/item/:id" element={content(<ContentItem />)} />
          <Route path="approvals" element={content(<Approvals />)} />
          <Route path="enquiries" element={guard(<EnquiryList />, "enquiries.view", "enquiries.manage")} />
          <Route path="enquiries/:id" element={guard(<EnquiryDetail />, "enquiries.view", "enquiries.manage")} />
          <Route path="administrators" element={guard(<Administrators />, "admins.view", "admins.manage")} />
          <Route path="roles" element={guard(<Roles />, "roles.manage")} />
          <Route path="audit-logs" element={guard(<AuditLogs />, "audit.view")} />
          <Route path="notifications" element={<NotificationList />} />
          <Route path="notifications/:id" element={<NotificationDetail />} />
          <Route path="my-profile" element={<Profile />} />
          <Route path="*" element={<div className="adm-card p-10 text-center">Page not found.</div>} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
