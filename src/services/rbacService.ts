import { ModuleId, PermissionAction, RolePermissionMatrix, UserRole } from '@/src/types/maritime';

export const ROLE_PERMISSION_MATRICES: RolePermissionMatrix[] = [
  {
    role: 'Admin',
    description: 'Full administrative governance across all operational, financial, data hub, AI, and user access modules.',
    modules: {
      dashboard: ['view', 'export'],
      financials: ['view', 'create', 'edit', 'delete', 'export'],
      vessels: ['view', 'create', 'edit', 'delete', 'export'],
      invoices: ['view', 'create', 'edit', 'delete', 'export'],
      cargo: ['view', 'create', 'edit', 'delete', 'export'],
      'data-hub': ['view', 'import_data', 'export'],
      reports: ['view', 'export'],
      'ai-search': ['view'],
      'ai-analytics': ['view', 'export'],
      predictive: ['view'],
      users: ['view', 'create', 'edit', 'delete', 'manage_users'],
    },
  },
  {
    role: 'Finance Analyst',
    description: 'Full control over Financial Intelligence and Invoice Management, plus read/export access to fleet, cargo, and BI analytics.',
    modules: {
      dashboard: ['view', 'export'],
      financials: ['view', 'create', 'edit', 'export'],
      vessels: ['view'],
      invoices: ['view', 'create', 'edit', 'export'],
      cargo: ['view'],
      'data-hub': ['view', 'import_data'],
      reports: ['view', 'export'],
      'ai-search': ['view'],
      'ai-analytics': ['view', 'export'],
      predictive: ['view'],
      users: ['view'],
    },
  },
  {
    role: 'Operations Analyst',
    description: 'Full operational management of Vessels, Cargo Logistics, Data Hub imports, and Predictive Delay Risk analysis.',
    modules: {
      dashboard: ['view', 'export'],
      financials: ['view'],
      vessels: ['view', 'create', 'edit', 'export'],
      invoices: ['view'],
      cargo: ['view', 'create', 'edit', 'export'],
      'data-hub': ['view', 'import_data'],
      reports: ['view', 'export'],
      'ai-search': ['view'],
      'ai-analytics': ['view', 'export'],
      predictive: ['view'],
      users: ['view'],
    },
  },
  {
    role: 'Executive',
    description: 'Read-only strategic oversight across Executive KPIs, Financial Trends, BI Reports, Natural Language Search, and Generative Briefs.',
    modules: {
      dashboard: ['view', 'export'],
      financials: ['view', 'export'],
      vessels: ['view'],
      invoices: ['view'],
      cargo: ['view'],
      'data-hub': ['view'],
      reports: ['view', 'export'],
      'ai-search': ['view'],
      'ai-analytics': ['view', 'export'],
      predictive: ['view'],
      users: ['view'],
    },
  },
];

export function hasPermission(role: UserRole, module: ModuleId, action: PermissionAction): boolean {
  const matrix = ROLE_PERMISSION_MATRICES.find((m) => m.role === role);
  if (!matrix) return false;
  return matrix.modules[module]?.includes(action) ?? false;
}

export function getRoleDescription(role: UserRole): string {
  return ROLE_PERMISSION_MATRICES.find((m) => m.role === role)?.description ?? '';
}
