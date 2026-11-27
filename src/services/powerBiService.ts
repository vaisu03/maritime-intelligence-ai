import { BIReport, PowerBIEmbedConfig, UserRole } from '@/src/types/maritime';

export interface PowerBIEmbedSessionPayload {
  reportId: string;
  workspaceId: string;
  embedUrl: string;
  tokenEndpoint: string;
  rlsEffectiveRoles: string[];
  status: 'Extension Point Configured (Native Recharts Active)';
}

/**
 * Extension point for Power BI Embedded SDK (`powerbi-client` / `powerbi-client-react`).
 * In production, `tokenEndpoint` calls the Express backend to exchange Azure AD service
 * principal credentials for a scoped Power BI Embed Token with Row-Level Security (RLS).
 */
export function buildPowerBIEmbedContract(report: BIReport, role: UserRole): PowerBIEmbedSessionPayload {
  const cfg: PowerBIEmbedConfig = report.powerBiConfig;
  const rlsRole = role === 'Admin' ? 'GlobalAdminRLS' : role.replace(/\s+/g, '') + 'RLS';

  return {
    reportId: cfg.reportId,
    workspaceId: cfg.workspaceId,
    embedUrl: cfg.embedUrlPattern,
    tokenEndpoint: `/api/powerbi/embed-token?reportId=${encodeURIComponent(cfg.reportId)}`,
    rlsEffectiveRoles: cfg.rlsEnabled ? [rlsRole] : [],
    status: 'Extension Point Configured (Native Recharts Active)',
  };
}
