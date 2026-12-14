import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, ClipboardCheck, MessageSquareText, X } from "lucide-react";
import { api } from "../../services/apiClient";
import { useAuth } from "../auth";
import { JUST_SIGNED_IN } from "./signInFlag";

const SHOW_FOR = 9000;
const total = (path) => api(path, { background: true }).then((r) => r.meta?.total ?? r.data.count);

/** What the Super Administrator is told: everything waiting. Others are told about enquiries only. */
async function waiting(isSuperAdmin, seesEnquiries) {
  const notes = [];
  if (isSuperAdmin) {
    const approvals = await total("/content/versions?status=PENDING&pageSize=1");
    if (approvals) notes.push({ id: "approvals", icon: ClipboardCheck, to: "/admin/approvals", text: `You have ${approvals} approval${approvals === 1 ? "" : "s"} pending` });
  }
  if (seesEnquiries) {
    const enquiries = await total("/enquiries?status=NEW&pageSize=1");
    if (enquiries) notes.push({ id: "enquiries", icon: MessageSquareText, to: "/admin/enquiries?status=NEW", text: enquiries === 1 ? "There is 1 new enquiry" : `There are ${enquiries} new enquiries` });
  }
  if (isSuperAdmin) {
    // Anything unread that the two lines above do not already cover, such as security alerts.
    const [all, ...covered] = await Promise.all([
      total("/notifications/unread-count"),
      total("/notifications?filter=unread&type=ENQUIRY&pageSize=1"),
      total("/notifications?filter=unread&type=CONTENT_SUBMITTED&pageSize=1"),
    ]);
    const other = all - covered.reduce((sum, n) => sum + n, 0);
    if (other > 0) notes.push({ id: "other", icon: Bell, to: "/admin/notifications", text: `You have ${other} other unread notification${other === 1 ? "" : "s"}` });
  }
  return notes;
}

/** Short phone-style popups shown once after each sign-in. */
export default function SignInPopups() {
  const { user, can } = useAuth();
  const navigate = useNavigate();
  const [notes, setNotes] = useState([]);
  const [paused, setPaused] = useState(false);
  const isSuperAdmin = user.admin.isSuperAdmin;
  const seesEnquiries = can("enquiries.view", "enquiries.manage");
  const locked = user.admin.mustChangePassword;

  useEffect(() => {
    // After a temporary password, wait until the new one has been chosen.
    if (locked || !sessionStorage.getItem(JUST_SIGNED_IN)) return undefined;
    let current = true;
    waiting(isSuperAdmin, seesEnquiries)
      .then((found) => {
        if (!current) return;
        sessionStorage.removeItem(JUST_SIGNED_IN);
        setNotes(found);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [locked, isSuperAdmin, seesEnquiries]);

  useEffect(() => {
    if (!notes.length || paused) return undefined;
    const timer = setTimeout(() => setNotes([]), SHOW_FOR);
    return () => clearTimeout(timer);
  }, [notes.length, paused]);

  const dismiss = (id) => setNotes((list) => list.filter((n) => n.id !== id));

  return (
    <div className="adm-popups" role="status" aria-live="polite" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      {notes.map(({ id, icon: Icon, to, text }, i) => (
        <div key={id} className="adm-popup" style={{ "--i": i }}>
          <button type="button" className="adm-popup-body" onClick={() => { dismiss(id); navigate(to); }}>
            <span className="adm-popup-icon"><Icon size={17} strokeWidth={1.9} /></span>
            <span className="truncate">{text}</span>
          </button>
          <button type="button" className="adm-popup-close" aria-label={`Dismiss: ${text}`} onClick={() => dismiss(id)}><X size={15} /></button>
        </div>
      ))}
    </div>
  );
}
