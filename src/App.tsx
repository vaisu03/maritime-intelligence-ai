import React from 'react';
import { AppShell } from '@/src/components/layout/AppShell';
import { SSOSignInView } from '@/src/components/layout/SSOSignInView';
import { AISearch } from '@/src/components/modules/AISearch';
import { BIReports } from '@/src/components/modules/BIReports';
import { CargoLogistics } from '@/src/components/modules/CargoLogistics';
import { ExecutiveDashboard } from '@/src/components/modules/ExecutiveDashboard';
import { FinancialIntelligence } from '@/src/components/modules/FinancialIntelligence';
import { GenerativeAnalytics } from '@/src/components/modules/GenerativeAnalytics';
import { InvoiceManagement } from '@/src/components/modules/InvoiceManagement';
import { MaritimeDataHub } from '@/src/components/modules/MaritimeDataHub';
import { PredictiveAnalytics } from '@/src/components/modules/PredictiveAnalytics';
import { UserRoleManagement } from '@/src/components/modules/UserRoleManagement';
import { VesselManagement } from '@/src/components/modules/VesselManagement';
import { MaritimeProvider, useMaritime } from '@/src/context/MaritimeContext';

const MaritimeWorkspace: React.FC = () => {
  const { isAuthenticated, activeModule } = useMaritime();

  if (!isAuthenticated) {
    return <SSOSignInView />;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <ExecutiveDashboard />;
      case 'financials':
        return <FinancialIntelligence />;
      case 'vessels':
        return <VesselManagement />;
      case 'invoices':
        return <InvoiceManagement />;
      case 'cargo':
        return <CargoLogistics />;
      case 'data-hub':
        return <MaritimeDataHub />;
      case 'reports':
        return <BIReports />;
      case 'ai-search':
        return <AISearch />;
      case 'ai-analytics':
        return <GenerativeAnalytics />;
      case 'predictive':
        return <PredictiveAnalytics />;
      case 'users':
        return <UserRoleManagement />;
      default:
        return <ExecutiveDashboard />;
    }
  };

  return <AppShell>{renderModule()}</AppShell>;
};

export default function App() {
  return (
    <MaritimeProvider>
      <MaritimeWorkspace />
    </MaritimeProvider>
  );
}
