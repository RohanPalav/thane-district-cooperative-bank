# Roles and permissions

- **Super Administrator:** every permission. Can approve their own change (logged as such); other administrators cannot. The last active one cannot be removed or deactivated.
- **Other administrators:** get permissions only through roles, which staff create under *Roles and permissions*.
- Nobody can grant a permission they do not hold, manage someone with more access than themselves, or change their own roles.

| Permission | Allows |
|---|---|
| enquiries.view / manage / sensitive | See enquiries / update them / reveal account numbers (each reveal is logged) |
| admins.view / manage | See / manage administrators |
| roles.manage | Create roles |
| audit.view | Read audit logs |
| content.<category>.edit / approve | Change / approve and publish one content category |

Suggested starting roles (create them in the panel): Content editor (edit), Content approver (approve), Enquiry officer (enquiries.view, manage), Auditor (audit.view).
