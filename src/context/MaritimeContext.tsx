import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  INITIAL_AI_QUERIES,
  INITIAL_AUDIT_LOGS,
  INITIAL_CARGO_MANIFESTS,
  INITIAL_DATASET_IMPORTS,
  INITIAL_FINANCIAL_RECORDS,
  INITIAL_INVOICES,
  INITIAL_PORTS,
  INITIAL_REPORTS,
  INITIAL_SHIPMENTS,
  INITIAL_USERS,
  INITIAL_VESSELS,
} from '@/src/data/syntheticData';
import { hasPermission } from '@/src/services/rbacService';
import {
  AIQueryLog,
  AuditLogEntry,
  BIReport,
  CargoManifest,
  DatasetImport,
  FinancialRecord,
  Invoice,
  ModuleId,
  PermissionAction,
  Port,
  Shipment,
  UserAccount,
  UserRole,
  Vessel,
} from '@/src/types/maritime';

interface StoredState {
  vessels: Vessel[];
  ports: Port[];
  shipments: Shipment[];
  cargoManifests: CargoManifest[];
  invoices: Invoice[];
  financials: FinancialRecord[];
  reports: BIReport[];
  users: UserAccount[];
  datasetImports: DatasetImport[];
  aiQueries: AIQueryLog[];
  auditLogs: AuditLogEntry[];
  currentUserId: string;
}

const STORAGE_KEY = 'maritime_intelligence_ai_mvp_v1';

function getDefaultState(): StoredState {
  return {
    vessels: INITIAL_VESSELS,
    ports: INITIAL_PORTS,
    shipments: INITIAL_SHIPMENTS,
    cargoManifests: INITIAL_CARGO_MANIFESTS,
    invoices: INITIAL_INVOICES,
    financials: INITIAL_FINANCIAL_RECORDS,
    reports: INITIAL_REPORTS,
    users: INITIAL_USERS,
    datasetImports: INITIAL_DATASET_IMPORTS,
    aiQueries: INITIAL_AI_QUERIES,
    auditLogs: INITIAL_AUDIT_LOGS,
    currentUserId: INITIAL_USERS[0].id,
  };
}

function loadState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    const defaults = getDefaultState();
    return {
      vessels: parsed.vessels ?? defaults.vessels,
      ports: parsed.ports ?? defaults.ports,
      shipments: parsed.shipments ?? defaults.shipments,
      cargoManifests: parsed.cargoManifests ?? defaults.cargoManifests,
      invoices: parsed.invoices ?? defaults.invoices,
      financials: parsed.financials ?? defaults.financials,
      reports: parsed.reports ?? defaults.reports,
      users: parsed.users ?? defaults.users,
      datasetImports: parsed.datasetImports ?? defaults.datasetImports,
      aiQueries: parsed.aiQueries ?? defaults.aiQueries,
      auditLogs: parsed.auditLogs ?? defaults.auditLogs,
      currentUserId: parsed.currentUserId ?? defaults.currentUserId,
    };
  } catch {
    return getDefaultState();
  }
}

interface MaritimeContextValue {
  state: StoredState;
  currentUser: UserAccount;
  isAuthenticated: boolean;
  activeModule: ModuleId;
  setActiveModule: (module: ModuleId) => void;
  selectedReportId: string | null;
  setSelectedReportId: (id: string | null) => void;
  can: (module: ModuleId, action: PermissionAction) => boolean;
  signInAsUser: (userId: string) => void;
  switchRolePreview: (role: UserRole) => void;
  signOut: () => void;

  // Vessel CRUD
  addVessel: (vessel: Vessel) => void;
  updateVessel: (vessel: Vessel) => void;
  deleteVessel: (vesselId: string) => void;

  // Invoice CRUD
  addInvoice: (invoice: Invoice) => void;
  updateInvoice: (invoice: Invoice) => void;
  markInvoicePaid: (invoiceId: string) => void;
  deleteInvoice: (invoiceId: string) => void;

  // Shipment CRUD
  addShipment: (shipment: Shipment) => void;
  updateShipment: (shipment: Shipment) => void;
  deleteShipment: (shipmentId: string) => void;

  // Financial CRUD
  upsertFinancialRecord: (record: FinancialRecord) => void;

  // CSV Import
  commitCsvImport: (payload: {
    importRecord: DatasetImport;
    vessels?: Vessel[];
    invoices?: Invoice[];
    shipments?: Shipment[];
  }) => void;

  // AI Query Log
  logAiQuery: (entry: AIQueryLog) => void;

  // User & Role Management
  addUser: (user: UserAccount) => void;
  updateUserRole: (userId: string, role: UserRole) => void;
  toggleUserStatus: (userId: string) => void;

  // Reset
  resetSyntheticData: () => void;
}

const MaritimeContext = createContext<MaritimeContextValue | null>(null);

export const MaritimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<StoredState>(loadState);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const currentUser =
    state.users.find((u) => u.id === state.currentUserId) ?? state.users[0];

  const appendAudit = useCallback(
    (
      prev: StoredState,
      module: AuditLogEntry['module'],
      action: string,
      details: string,
      entityId?: string,
      actorOverride?: UserAccount
    ): AuditLogEntry[] => {
      const actor = actorOverride ?? prev.users.find((u) => u.id === prev.currentUserId) ?? prev.users[0];
      const entry: AuditLogEntry = {
        id: `AUD-${Date.now().toString().slice(-5)}`,
        timestamp: new Date().toISOString(),
        actorName: actor.name,
        actorRole: actor.role,
        module,
        action,
        entityId,
        details,
      };
      return [entry, ...prev.auditLogs].slice(0, 80);
    },
    []
  );

  const can = useCallback(
    (module: ModuleId, action: PermissionAction) => {
      return hasPermission(currentUser.role, module, action);
    },
    [currentUser.role]
  );

  const signInAsUser = useCallback(
    (userId: string) => {
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId) ?? prev.users[0];
        const updatedUsers = prev.users.map((u) =>
          u.id === target.id ? { ...u, lastLoginAt: new Date().toISOString() } : u
        );
        return {
          ...prev,
          users: updatedUsers,
          currentUserId: target.id,
          auditLogs: appendAudit(
            prev,
            'auth',
            'SSO Sign-In',
            `Signed in as ${target.name} (${target.role}) via ${target.ssoProvider}.`,
            target.id,
            target
          ),
        };
      });
      setIsAuthenticated(true);
    },
    [appendAudit]
  );

  const switchRolePreview = useCallback(
    (role: UserRole) => {
      const matchingUser = state.users.find((u) => u.role === role && u.status === 'Active');
      if (matchingUser) {
        signInAsUser(matchingUser.id);
      }
    },
    [signInAsUser, state.users]
  );

  const signOut = useCallback(() => {
    setState((prev) => ({
      ...prev,
      auditLogs: appendAudit(prev, 'auth', 'Session Ended', `Signed out ${currentUser.name}.`),
    }));
    setIsAuthenticated(false);
  }, [appendAudit, currentUser.name]);

  const addVessel = useCallback(
    (vessel: Vessel) => {
      setState((prev) => ({
        ...prev,
        vessels: [vessel, ...prev.vessels],
        auditLogs: appendAudit(prev, 'vessels', 'Created Vessel', `Added ${vessel.name} (${vessel.type}).`, vessel.id),
      }));
    },
    [appendAudit]
  );

  const updateVessel = useCallback(
    (vessel: Vessel) => {
      setState((prev) => ({
        ...prev,
        vessels: prev.vessels.map((v) => (v.id === vessel.id ? vessel : v)),
        auditLogs: appendAudit(
          prev,
          'vessels',
          'Updated Vessel',
          `Updated ${vessel.name} (${vessel.operationalStatus} / ${vessel.maintenanceStatus}).`,
          vessel.id
        ),
      }));
    },
    [appendAudit]
  );

  const deleteVessel = useCallback(
    (vesselId: string) => {
      setState((prev) => {
        const target = prev.vessels.find((v) => v.id === vesselId);
        return {
          ...prev,
          vessels: prev.vessels.filter((v) => v.id !== vesselId),
          auditLogs: appendAudit(prev, 'vessels', 'Deleted Vessel', `Removed ${target?.name ?? vesselId} from registry.`, vesselId),
        };
      });
    },
    [appendAudit]
  );

  const addInvoice = useCallback(
    (invoice: Invoice) => {
      setState((prev) => ({
        ...prev,
        invoices: [invoice, ...prev.invoices],
        auditLogs: appendAudit(
          prev,
          'invoices',
          'Created Invoice',
          `Logged ${invoice.invoiceNumber} for ${invoice.vendor} ($${invoice.amountUsd.toLocaleString()}).`,
          invoice.invoiceNumber
        ),
      }));
    },
    [appendAudit]
  );

  const updateInvoice = useCallback(
    (invoice: Invoice) => {
      setState((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) => (inv.id === invoice.id ? invoice : inv)),
        auditLogs: appendAudit(
          prev,
          'invoices',
          'Updated Invoice',
          `Updated ${invoice.invoiceNumber} status to ${invoice.status}.`,
          invoice.invoiceNumber
        ),
      }));
    },
    [appendAudit]
  );

  const markInvoicePaid = useCallback(
    (invoiceId: string) => {
      const paidDate = new Date().toISOString().slice(0, 10);
      setState((prev) => {
        const actor = prev.users.find((u) => u.id === prev.currentUserId) ?? prev.users[0];
        let invNumber = invoiceId;
        const updatedInvoices = prev.invoices.map((inv) => {
          if (inv.id !== invoiceId) return inv;
          invNumber = inv.invoiceNumber;
          return {
            ...inv,
            status: 'Paid' as const,
            paidDate,
            updatedAt: new Date().toISOString(),
            history: [
              ...inv.history,
              {
                timestamp: new Date().toISOString(),
                action: 'Marked Paid',
                actor: actor.name,
                note: 'Settlement confirmed in Accounts Payable workflow',
              },
            ],
          };
        });
        return {
          ...prev,
          invoices: updatedInvoices,
          auditLogs: appendAudit(prev, 'invoices', 'Settled Invoice', `Marked ${invNumber} as Paid.`, invNumber),
        };
      });
    },
    [appendAudit]
  );

  const deleteInvoice = useCallback(
    (invoiceId: string) => {
      setState((prev) => {
        const target = prev.invoices.find((i) => i.id === invoiceId);
        return {
          ...prev,
          invoices: prev.invoices.filter((i) => i.id !== invoiceId),
          auditLogs: appendAudit(
            prev,
            'invoices',
            'Deleted Invoice',
            `Removed ${target?.invoiceNumber ?? invoiceId}.`,
            target?.invoiceNumber ?? invoiceId
          ),
        };
      });
    },
    [appendAudit]
  );

  const addShipment = useCallback(
    (shipment: Shipment) => {
      const manifest: CargoManifest = {
        id: `CRG-${Date.now().toString().slice(-4)}`,
        shipmentId: shipment.id,
        cargoType: shipment.cargoType,
        hsCode: '8479.89',
        weightMt: shipment.weightMt,
        volumeCbm: Math.round(shipment.weightMt * 1.3),
        hazardous: false,
        temperatureControlled: false,
        declaredValueUsd: Math.round(shipment.freightRevenueUsd * 6.2),
      };
      setState((prev) => ({
        ...prev,
        shipments: [shipment, ...prev.shipments],
        cargoManifests: [manifest, ...prev.cargoManifests],
        auditLogs: appendAudit(
          prev,
          'cargo',
          'Created Shipment',
          `Scheduled ${shipment.id} (${shipment.cargoType}, ${shipment.weightMt.toLocaleString()} MT).`,
          shipment.id
        ),
      }));
    },
    [appendAudit]
  );

  const updateShipment = useCallback(
    (shipment: Shipment) => {
      setState((prev) => ({
        ...prev,
        shipments: prev.shipments.map((s) => (s.id === shipment.id ? shipment : s)),
        auditLogs: appendAudit(
          prev,
          'cargo',
          'Updated Shipment',
          `Updated ${shipment.id} status to ${shipment.status}.`,
          shipment.id
        ),
      }));
    },
    [appendAudit]
  );

  const deleteShipment = useCallback(
    (shipmentId: string) => {
      setState((prev) => ({
        ...prev,
        shipments: prev.shipments.filter((s) => s.id !== shipmentId),
        cargoManifests: prev.cargoManifests.filter((c) => c.shipmentId !== shipmentId),
        auditLogs: appendAudit(prev, 'cargo', 'Deleted Shipment', `Removed shipment ${shipmentId}.`, shipmentId),
      }));
    },
    [appendAudit]
  );

  const upsertFinancialRecord = useCallback(
    (record: FinancialRecord) => {
      setState((prev) => {
        const exists = prev.financials.some((f) => f.id === record.id || f.period === record.period);
        const nextFinancials = exists
          ? prev.financials.map((f) => (f.id === record.id || f.period === record.period ? record : f))
          : [...prev.financials, record].sort((a, b) => a.period.localeCompare(b.period));
        return {
          ...prev,
          financials: nextFinancials,
          auditLogs: appendAudit(
            prev,
            'financials',
            exists ? 'Updated Financial Period' : 'Logged Financial Period',
            `Recorded ${record.periodLabel} ledger (Net Profit $${record.netProfitUsd.toLocaleString()}).`,
            record.id
          ),
        };
      });
    },
    [appendAudit]
  );

  const commitCsvImport = useCallback(
    (payload: {
      importRecord: DatasetImport;
      vessels?: Vessel[];
      invoices?: Invoice[];
      shipments?: Shipment[];
    }) => {
      setState((prev) => ({
        ...prev,
        vessels: payload.vessels?.length ? [...payload.vessels, ...prev.vessels] : prev.vessels,
        invoices: payload.invoices?.length ? [...payload.invoices, ...prev.invoices] : prev.invoices,
        shipments: payload.shipments?.length ? [...payload.shipments, ...prev.shipments] : prev.shipments,
        datasetImports: [payload.importRecord, ...prev.datasetImports],
        auditLogs: appendAudit(
          prev,
          'data-hub',
          'Committed CSV Import',
          `Imported ${payload.importRecord.validRows} valid ${payload.importRecord.targetEntity} rows from ${payload.importRecord.fileName}.`,
          payload.importRecord.id
        ),
      }));
    },
    [appendAudit]
  );

  const logAiQuery = useCallback((entry: AIQueryLog) => {
    setState((prev) => ({
      ...prev,
      aiQueries: [entry, ...prev.aiQueries].slice(0, 40),
    }));
  }, []);

  const addUser = useCallback(
    (user: UserAccount) => {
      setState((prev) => ({
        ...prev,
        users: [...prev.users, user],
        auditLogs: appendAudit(prev, 'users', 'Provisioned User', `Added ${user.name} as ${user.role}.`, user.id),
      }));
    },
    [appendAudit]
  );

  const updateUserRole = useCallback(
    (userId: string, role: UserRole) => {
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        return {
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
          auditLogs: appendAudit(
            prev,
            'users',
            'Changed User Role',
            `Changed ${target?.name ?? userId} role to ${role}.`,
            userId
          ),
        };
      });
    },
    [appendAudit]
  );

  const toggleUserStatus = useCallback(
    (userId: string) => {
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        const nextStatus = target?.status === 'Active' ? 'Suspended' : 'Active';
        return {
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u)),
          auditLogs: appendAudit(
            prev,
            'users',
            'Updated Account Status',
            `Set ${target?.name ?? userId} to ${nextStatus}.`,
            userId
          ),
        };
      });
    },
    [appendAudit]
  );

  const resetSyntheticData = useCallback(() => {
    const fresh = getDefaultState();
    setState(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  }, []);

  return (
    <MaritimeContext.Provider
      value={{
        state,
        currentUser,
        isAuthenticated,
        activeModule,
        setActiveModule,
        selectedReportId,
        setSelectedReportId,
        can,
        signInAsUser,
        switchRolePreview,
        signOut,
        addVessel,
        updateVessel,
        deleteVessel,
        addInvoice,
        updateInvoice,
        markInvoicePaid,
        deleteInvoice,
        addShipment,
        updateShipment,
        deleteShipment,
        upsertFinancialRecord,
        commitCsvImport,
        logAiQuery,
        addUser,
        updateUserRole,
        toggleUserStatus,
        resetSyntheticData,
      }}
    >
      {children}
    </MaritimeContext.Provider>
  );
};

export function useMaritime(): MaritimeContextValue {
  const ctx = useContext(MaritimeContext);
  if (!ctx) {
    throw new Error('useMaritime must be used inside MaritimeProvider');
  }
  return ctx;
}
