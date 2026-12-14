import { contentTypes } from "../content/types.js";

export interface PermissionDef {
  code: string;
  label: string;
  groupName: string;
}

export const permissionCatalog: PermissionDef[] = [
  { code: "enquiries.view", label: "View enquiries", groupName: "Enquiries" },
  { code: "enquiries.manage", label: "Update enquiry status and notes", groupName: "Enquiries" },
  { code: "enquiries.sensitive", label: "Reveal customer and account numbers", groupName: "Enquiries" },
  { code: "admins.view", label: "View administrators", groupName: "Administration" },
  { code: "admins.manage", label: "Add and manage administrators", groupName: "Administration" },
  { code: "roles.manage", label: "Create roles and assign permissions", groupName: "Administration" },
  { code: "audit.view", label: "View audit logs", groupName: "Administration" },
  ...contentTypes.flatMap((t) => [
    { code: `content.${t.type}.edit`, label: `${t.label}: add and change`, groupName: "Website content" },
    { code: `content.${t.type}.approve`, label: `${t.label}: approve and publish`, groupName: "Website content" },
  ]),
];

export function effectivePermissions(isSuperAdmin: boolean, assigned: string[]) {
  return new Set(isSuperAdmin ? permissionCatalog.map((p) => p.code) : assigned);
}
