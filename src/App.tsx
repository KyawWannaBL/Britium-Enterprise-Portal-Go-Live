// @ts-nocheck
import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AppLayout } from '@/components/AppLayout';

// --- Page Imports ---
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import OperationsPage from '@/pages/OperationsPage';
import OperationManagementPortalPage from '@/pages/OperationManagementPortalPage';
import SupervisorPortalPage from '@/pages/SupervisorPortalPage';
import DispatchPage from '@/pages/DispatchPage';
import DeliveryDispatchBoard from '@/pages/DeliveryDispatchBoard';
import DeliveryWorkflowOperations from '@/pages/DeliveryWorkflowOperations';
import DeliveryExceptionCenter from '@/pages/DeliveryExceptionCenter';
import DeliveryHighDensityHubPage from '@/pages/DeliveryHighDensityHubPage';
import CODSettlementPage from '@/pages/CODSettlementPage';
import CodSettlementCenter from '@/pages/CodSettlementCenter';
import AnalyticsPage from '@/pages/AnalyticsPage';
import BranchOfficePage from '@/pages/BranchOfficePage';
import CustomerServicePage from '@/pages/CustomerServicePage';
import CustomerServiceGoLivePage from '@/pages/CustomerServiceGoLivePage';
import DataEntryPage from '@/pages/DataEntryPage';
import DataEntryBatchTemplatePage from '@/pages/DataEntryBatchTemplatePage';
import DataEntryOperationsDashboard from '@/pages/DataEntryOperationsDashboard';
import FinancePage from '@/pages/FinancePage';
import FinanceGoLiveReportsPage from '@/pages/FinanceGoLiveReportsPage';
import InvoicePrintStudioPage from '@/pages/InvoicePrintStudioPage';
import AccountManagementPage from '@/pages/AccountManagementPage';
import AdminHrPortal from '@/pages/AdminHrPortal';
import WarehousePage from '@/pages/WarehousePage';
import FieldTeamPortal from '@/pages/FieldTeamPortal';
import BusinessDevelopmentManagerPortal from '@/pages/BusinessDevelopmentManagerPortal';
import MarketingPortalPage from '@/pages/MarketingPortalPage';
import MarketingPage from '@/pages/MarketingPage';
import MerchantPage from '@/pages/MerchantPage';
import DriverPage from '@/pages/DriverPage';
import DriverDashboard from '@/pages/DriverDashboard';
import HelperDashboard from '@/pages/HelperDashboard';
import MasterDataPortal from '@/pages/MasterDataPortal';
import TariffMasterGoLivePage from '@/pages/TariffMasterGoLivePage';
import WayManagementPlanPage from '@/pages/WayManagementPlanPage';
import WayplanManagementGoLivePage from '@/pages/WayplanManagementGoLivePage';
import { RiderDashboard } from '@/pages/RiderDashboard';

// --- Wrapper Component ---
function Protected({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Core Dashboard */}
          <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
          
          {/* Operations & Management */}
          <Route path="/operations" element={<Protected><OperationsPage /></Protected>} />
          <Route path="/operations/dashboard" element={<Protected><Dashboard /></Protected>} />
          <Route path="/operation-management" element={<Protected><OperationManagementPortalPage /></Protected>} />
          <Route path="/operations/operation-management" element={<Protected><OperationManagementPortalPage /></Protected>} />
          <Route path="/supervisor" element={<Protected><SupervisorPortalPage /></Protected>} />
          
          {/* Dispatch & Delivery */}
          <Route path="/dispatch" element={<Protected><DispatchPage /></Protected>} />
          <Route path="/delivery-dispatch" element={<Protected><DeliveryDispatchBoard /></Protected>} />
          <Route path="/delivery-workflow" element={<Protected><DeliveryWorkflowOperations /></Protected>} />
          <Route path="/delivery-exceptions" element={<Protected><DeliveryExceptionCenter /></Protected>} />
          <Route path="/exceptions" element={<Protected><DeliveryExceptionCenter /></Protected>} />
          <Route path="/delivery-high-density" element={<Protected><DeliveryHighDensityHubPage /></Protected>} />
          
          {/* Finance & COD */}
          <Route path="/cod-settlement" element={<Protected><CODSettlementPage /></Protected>} />
          <Route path="/cod-center" element={<Protected><CodSettlementCenter /></Protected>} />
          <Route path="/finance" element={<Protected><FinancePage /></Protected>} />
          <Route path="/finance-reports" element={<Protected><FinanceGoLiveReportsPage /></Protected>} />
          <Route path="/invoice-print" element={<Protected><InvoicePrintStudioPage /></Protected>} />
          
          {/* Customer Service & Data Entry */}
          <Route path="/customer-service" element={<Protected><CustomerServicePage /></Protected>} />
          <Route path="/cs-golive" element={<Protected><CustomerServiceGoLivePage /></Protected>} />
          <Route path="/data-entry" element={<Protected><DataEntryPage /></Protected>} />
          <Route path="/data-entry-batch" element={<Protected><DataEntryBatchTemplatePage /></Protected>} />
          <Route path="/data-entry-ops" element={<Protected><DataEntryOperationsDashboard /></Protected>} />
          
          {/* Administration & Master Data */}
          <Route path="/admin-hr" element={<Protected><AdminHrPortal /></Protected>} />
          <Route path="/account-management" element={<Protected><AccountManagementPage /></Protected>} />
          <Route path="/branch-office" element={<Protected><BranchOfficePage /></Protected>} />
          <Route path="/warehouse" element={<Protected><WarehousePage /></Protected>} />
          <Route path="/master-data" element={<Protected><MasterDataPortal /></Protected>} />
          <Route path="/tariff" element={<Protected><TariffMasterGoLivePage /></Protected>} />
          
          {/* Wayplan & Growth */}
          <Route path="/way-management" element={<Protected><WayManagementPlanPage /></Protected>} />
          <Route path="/wayplan-golive" element={<Protected><WayplanManagementGoLivePage /></Protected>} />
          <Route path="/marketing" element={<Protected><MarketingPortalPage /></Protected>} />
          <Route path="/marketing-page" element={<Protected><MarketingPage /></Protected>} />
          <Route path="/bd-manager" element={<Protected><BusinessDevelopmentManagerPortal /></Protected>} />
          <Route path="/merchant" element={<Protected><MerchantPage /></Protected>} />
          <Route path="/analytics" element={<Protected><AnalyticsPage /></Protected>} />
          <Route path="/audit-logs" element={<Protected><AnalyticsPage /></Protected>} />
          
          {/* Field Team & Drivers */}
          <Route path="/field-team" element={<Protected><FieldTeamPortal mode="rider" /></Protected>} />
          <Route path="/driver" element={<Protected><DriverPage /></Protected>} />
          <Route path="/driver/dashboard" element={<Protected><DriverDashboard /></Protected>} />
          <Route path="/helper/dashboard" element={<Protected><HelperDashboard /></Protected>} />
          
          {/* Rider App Routes */}
          <Route path="/rider/dashboard" element={<Protected><RiderDashboard /></Protected>} />
          <Route path="/rider/jobs" element={<Protected><DeliveryWorkflowOperations /></Protected>} />
          <Route path="/rider/cod" element={<Protected><CODSettlementPage /></Protected>} />
          <Route path="/rider/earnings" element={<Protected><AnalyticsPage /></Protected>} />
          <Route path="/rider/pickup" element={<Protected><DeliveryDispatchBoard /></Protected>} />
          <Route path="/rider/proof" element={<Protected><DeliveryWorkflowOperations /></Protected>} />
          <Route path="/rider/sync" element={<Protected><Dashboard /></Protected>} />
          
          {/* Catch-all Route for 404s */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}