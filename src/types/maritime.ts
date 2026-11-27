export type UserRole = 'Admin' | 'Finance Analyst' | 'Operations Analyst' | 'Executive';

export type ModuleId =
  | 'dashboard'
  | 'financials'
  | 'vessels'
  | 'invoices'
  | 'cargo'
  | 'data-hub'
  | 'reports'
  | 'ai-search'
  | 'ai-analytics'
  | 'predictive'
  | 'users';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'export' | 'manage_users' | 'import_data';

export interface RolePermissionMatrix {
  role: UserRole;
  description: string;
  modules: Record<ModuleId, PermissionAction[]>;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  status: 'Active' | 'Suspended';
  ssoProvider: 'Microsoft Entra ID' | 'Okta Enterprise' | 'Google Workspace';
  lastLoginAt: string;
  createdAt: string;
}

export type VesselType = 'Container Ship' | 'Bulk Carrier' | 'Oil Tanker' | 'LNG Carrier' | 'Ro-Ro Cargo';
export type OperationalStatus = 'Active' | 'In Port' | 'Maintenance' | 'Laid Up';
export type MaintenanceStatus = 'Up to Date' | 'Due Soon' | 'In Drydock' | 'Inspection Required';

export interface VesselSpecifications {
  imoNumber: string;
  lengthOverallMeters: number;
  beamMeters: number;
  maxDraftMeters: number;
  mainEngineKw: number;
  serviceSpeedKnots: number;
  dailyOperatingCostUsd: number;
  teuCapacity?: number;
}

export interface Vessel {
  id: string;
  name: string;
  type: VesselType;
  flag: string;
  capacityDwt: number;
  buildYear: number;
  operationalStatus: OperationalStatus;
  maintenanceStatus: MaintenanceStatus;
  homePortId: string;
  lastInspectionDate: string;
  specs: VesselSpecifications;
  updatedAt: string;
}

export interface Port {
  id: string;
  code: string;
  name: string;
  country: string;
  region: 'Europe' | 'Asia-Pacific' | 'North America' | 'Middle East' | 'South America';
  avgTurnaroundHours: number;
  congestionIndex: 'Low' | 'Moderate' | 'Elevated';
}

export type ShipmentStatus = 'Scheduled' | 'In Transit' | 'At Port' | 'Delayed' | 'Delivered';

export interface CargoManifest {
  id: string;
  shipmentId: string;
  cargoType: string;
  hsCode: string;
  weightMt: number;
  volumeCbm: number;
  hazardous: boolean;
  temperatureControlled: boolean;
  declaredValueUsd: number;
}

export interface Shipment {
  id: string;
  vesselId: string;
  originPortId: string;
  destinationPortId: string;
  cargoType: string;
  weightMt: number;
  departureDate: string;
  expectedArrival: string;
  actualArrival: string | null;
  status: ShipmentStatus;
  freightRevenueUsd: number;
  delayReason?: string;
  updatedAt: string;
}

export type InvoiceStatus = 'Paid' | 'Pending' | 'Overdue' | 'Disputed';
export type InvoiceCategory = 'Bunkering & Fuel' | 'Port Dues & Pilotage' | 'Vessel Maintenance' | 'Crew & Provisions' | 'Stevedoring & Cargo';

export interface InvoiceHistoryItem {
  timestamp: string;
  action: string;
  actor: string;
  note?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  vendor: string;
  vesselId: string;
  shipmentId?: string;
  category: InvoiceCategory;
  amountUsd: number;
  issueDate: string;
  dueDate: string;
  paidDate: string | null;
  status: InvoiceStatus;
  history: InvoiceHistoryItem[];
  updatedAt: string;
}

export interface FinancialRecord {
  id: string;
  period: string; // YYYY-MM
  periodLabel: string; // e.g. Jan 2026
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  revenueUsd: number;
  fuelCostUsd: number;
  portChargesUsd: number;
  crewCostUsd: number;
  maintenanceCostUsd: number;
  charterAndAdminUsd: number;
  operatingCostsUsd: number;
  netProfitUsd: number;
  cargoVolumeMt: number;
  voyagesCompleted: number;
  updatedAt: string;
}

export type ReportCategory = 'Financial' | 'Fleet Ops' | 'Cargo & Trade' | 'Compliance & Payables';

export interface PowerBIEmbedConfig {
  workspaceId: string;
  reportId: string;
  datasetId: string;
  embedUrlPattern: string;
  rlsEnabled: boolean;
  requiredScopes: string[];
}

export interface BIReport {
  id: string;
  title: string;
  category: ReportCategory;
  description: string;
  ownerDepartment: string;
  author: string;
  refreshCadence: 'Daily' | 'Weekly' | 'Monthly';
  lastRefreshedAt: string;
  dataSources: string[];
  tags: string[];
  chartType: 'revenue-profit' | 'cost-breakdown' | 'fleet-utilization' | 'trade-corridors' | 'invoice-aging' | 'delay-drivers';
  powerBiConfig: PowerBIEmbedConfig;
}

export type ImportTargetEntity = 'vessels' | 'invoices' | 'shipments';

export interface ImportValidationIssue {
  rowNumber: number;
  column: string;
  severity: 'error' | 'cleaned';
  message: string;
  originalValue: string;
  resolvedValue?: string;
}

export interface DatasetImport {
  id: string;
  fileName: string;
  targetEntity: ImportTargetEntity;
  uploadedBy: string;
  uploadedAt: string;
  totalRows: number;
  validRows: number;
  cleanedFields: number;
  errorRows: number;
  status: 'Committed' | 'Failed Validation' | 'Partial Commit';
  summary: string;
}

export interface AIQueryLog {
  id: string;
  query: string;
  askedBy: string;
  askedAt: string;
  intent: string;
  matchedRecordCount: number;
  referencedReportIds: string[];
  mode: 'Synthetic Query Engine' | 'Gemini API';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  module: ModuleId | 'auth';
  action: string;
  entityId?: string;
  details: string;
}

export interface GenerativeAnalysisBrief {
  focusArea: 'Financial Trends' | 'Vessel Performance' | 'Cargo Flows' | 'Invoice Workflows';
  dateRangeLabel: string;
  generatedAt: string;
  modeLabel: string;
  executiveSummary: string;
  keyFindings: Array<{
    title: string;
    metricValue: string;
    narrative: string;
  }>;
  evidenceRecords: Array<{
    referenceId: string;
    label: string;
    detail: string;
  }>;
  limitations: string[];
}

export interface MLPredictionRequest {
  shipmentId: string;
  vesselId: string;
  vesselAgeYears: number;
  maintenanceStatus: MaintenanceStatus;
  originCongestion: Port['congestionIndex'];
  destinationCongestion: Port['congestionIndex'];
  cargoWeightMt: number;
  seasonalWeatherFactor: number; // 1.0 - 2.0 synthetic multiplier
  portTurnaroundBufferHours: number;
}

export interface MLPredictionResponse {
  shipmentId: string;
  riskTier: 'Low' | 'Moderate' | 'Elevated' | 'High';
  syntheticRiskIndex: number; // 0 - 100 synthetic composite score
  estimatedDelayHoursRange: string;
  topDrivers: Array<{
    factor: string;
    impact: 'Positive' | 'Neutral' | 'Risk Driver';
    explanation: string;
  }>;
  modelMetadata: {
    engine: string;
    integrationEndpoint: string;
    accuracyDisclosure: string;
    isSyntheticPreview: boolean;
  };
}
