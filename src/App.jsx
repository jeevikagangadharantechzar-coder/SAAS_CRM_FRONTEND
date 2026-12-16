import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import React, { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { clearCredentials } from "./store/authSlice";
import "./App.css";
import { applyTenantBranding } from "./utils/applyTenantBranding";
import axios from "axios";

import Login from "./pages/auth/login";
import Layout from "./navbar/Layout";
import PrivateRoute from "./pages/auth/PrivateRoute";

// SuperAdmin Files
import SuperAdminRoute from "./pages/auth/SuperAdminRoute";
import SuperAdminLogin from "./pages/auth/SuperAdminLogin";
import SuperAdminLayout from "./pages/superadmin/SuperAdminLayout";
import SuperAdminDashboard from "./pages/superadmin/SuperAdminDashboard";
import SuperAdminTenants from "./pages/superadmin/SuperAdminTenants";
import CreateTenant from "./pages/superadmin/CreateTenant";
import SuperAdminSettings from "./pages/superadmin/SuperAdminSettings";
import SuperAdminProfile from "./pages/superadmin/SuperAdminProfile";
import SubscriptionPlans from "./pages/superadmin/SubscriptionPlans";
import CreatePlan from "./pages/superadmin/SubscriptionPlans/CreatePlan";
import EditPlan from "./pages/superadmin/SubscriptionPlans/EditPlan";
import PlanDetail from "./pages/superadmin/SubscriptionPlans/PlanDetail";
import UpgradePlan from "./pages/superadmin/SubscriptionPlans/UpgradePlan";
import ViewPlans from "./pages/superadmin/SubscriptionPlans/ViewPlans";
import UpgradeRequests from "./pages/superadmin/UpgradeRequests";
import SupportTickets from "./pages/superadmin/SupportTickets";
import TenantDetail from "./pages/superadmin/TenantDetail";
import FreeTrialSignups from "./pages/superadmin/FreeTrialSignups";
import SuperAdminUserRoles from "./pages/superadmin/SuperAdminUserRoles";
import FreeTrialAnalysis from "./pages/superadmin/conversion_analysis/FreeTrialAnalysis";

// Providers
import { NotificationProvider } from "./context/NotificationContext";
import { SocketProvider } from "./context/SocketContext";
import { TargetSocketProvider } from "./context/TargetSocketContext";
import { FreeTrialProvider } from "./context/FreeTrialContext";
import TrialReminderBanner from "./components/FreeTrial/TrialReminderBanner";
import AdminDashboard from "./AdminDashboard/dashboard";
import Leads from "./pages/Leads/Leads";
import RejectedLeads from "./pages/Leads/RejectedLeads";
import CreateLeads from "./pages/Leads/CreateLeads";
import { AllDeals } from "./pages/Deals/allDeals";
import RejectedDeals from "./pages/Deals/RejectedDeals";
import TrashPage from "./pages/Trash/TrashPage";
import CreateDeal from "./pages/Deals/CreateDeal";
import Pipeline_view from "./pages/Pipeline_View/Pipelien_view";
import Pipeline_modal_view from "./pages/Pipeline_View/Pipeline_modal_view";
import ProposalHead from "./pages/proposal/ProposalHead";
import SendProposal from "./pages/proposal/SendProposal";
import DraftsPage from "./pages/proposal/DraftsPage";
import InvoiceHead from "./pages/invoice/InvoiceHead";
import InvoiceView from "./pages/invoice/InvoiceView";
import IncentivesList from "./pages/incentives/IncentivesList";
import IncentiveDetail from "./pages/incentives/IncentiveDetail";
import ManagerIncentiveDetail from "./pages/incentives/ManagerIncentiveDetail";
import ScheduleView from "./pages/Schedule/ScheduleView";
import Activity from "./pages/activityList/Activity";
import UserManagement from "./pages/useroles/UserManagement";
import ReportsPage from "./pages/reports/ReportsPage";
import EmailChat from "./pages/Email_chat/EmailChat";
import MassEmail from "./pages/Email/MassEmail";
import CreateEmail from "./pages/Email/CreateEmail";
import ScheduledEmails from "./pages/Email/ScheduledEmails";
import EmailHistory from "./pages/Email/EmailHistory";
import Settings from "./pages/settings/Settings";
import NotificationsPage from "./pages/notification/NotificationsPage";
import ViewLead from "./pages/Leads/ViewLead";
import DocumentHub from "./pages/DocumentHub/DocumentHub";
import ViewProposal from "./pages/proposal/ViewProposal";

import DealIntelligenceDashboard from "./pages/Dealmetrics/pipeline";
import LostDealAnalytics from "./pages/LostDealModal/Lostdealreason";
import LeadLossAnalytics from "./pages/Leads/LeadLossAnalytics";
import CLVDashboard from "./pages/Clv/CLVDashboard";
import ClientCLVDetails from "./pages/Clv/ClientCLVDetails";
import AllStreakLeaderboard from "./pages/streak/AllStreakLeaderboard";

import { Meetings } from "./pages/meetings/Meetings";
import AssetsManagement from "./pages/assets/AssetsManagement";
import CatalogManagement from "./pages/catalog/CatalogManagement";
import GoogleIntegration from "./pages/settings/GoogleIntegration";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Support from "./pages/support/UserSupportView";
import WebsiteContactForm from "./pages/website/WebsiteContactForm";
import TaskManagement from "./pages/tasks/TaskManagement";
import AssignedTasks from "./pages/tasks/AssignedTasks";
import TargetManagement from "./pages/targets/TargetManagement";
import MyTargets from "./pages/targets/MyTargets";
import ResetPassword from "./pages/password/ResetPassword";
import Integrations from "./pages/integrations/Integrations";
import FacebookCallback from "./pages/integrations/FacebookCallback";
import LinkedInCallback from "./pages/integrations/LinkedInCallback";
import WhatsAppCallback from "./pages/integrations/WhatsAppCallback";
import InstagramCallback from "./pages/integrations/InstagramCallback";
import WhatsAppChat from "./pages/WhatsApp/WhatsAppChat";
import InstagramInbox from "./pages/instagram/InstagramInbox";
import FacebookInbox from "./pages/facebook/FacebookInbox";
import MessagesPage from "./pages/Messages/MessagesPage";
import DeviceRequests from "./pages/security/DeviceRequests";
import LiveLocations from "./pages/security/LiveLocations";

import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import FreeTrialSignupDetail from "./pages/superadmin/FreeetrialSignupDetail";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function App() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const { token, slug } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  useEffect(() => {
    // 1. Inactivity Auto-Logout (30 Minutes)
    let lastUpdate = 0;
    const updateActivity = () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      const now = Date.now();
      if (now - lastUpdate > 5000) {
        localStorage.setItem("lastActivity", now.toString());
        lastUpdate = now;
      }
    };

    // Add activity listeners
    const activityEvents = ["mousedown", "keydown", "scroll", "click", "touchstart"];
    activityEvents.forEach(event => window.addEventListener(event, updateActivity));

    // Initialize lastActivity if logged in
    if (localStorage.getItem("token") && !localStorage.getItem("lastActivity")) {
      localStorage.setItem("lastActivity", Date.now().toString());
    }

    // Check inactivity every 10 seconds
    const interval = setInterval(() => {
      const token = localStorage.getItem("token");
      if (!token) return;

      const lastActivity = parseInt(localStorage.getItem("lastActivity") || "0");
      if (lastActivity > 0 && Date.now() - lastActivity > 30 * 60 * 1000) {
        axios.post(
          `${API_URL}/users/logout`,
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        ).catch((err) => {
          console.error("Inactivity auto-logout error:", err);
        });

        // Logout user
        localStorage.removeItem("token");
        localStorage.removeItem("tenantSlug");
        localStorage.removeItem("user");
        localStorage.removeItem("lastActivity");
        dispatch(clearCredentials());

        const pathSegments = window.location.pathname.split("/");
        const slug = pathSegments[1];
        if (slug && slug !== "login" && !window.location.pathname.startsWith("/superadmin")) {
          window.location.href = `/${slug}/login?inactive=true`;
        } else {
          window.location.href = "/";
        }
      }
    }, 10000);

    // 2. Storage Change sync listener (logs out other tabs instantly if logged out)
    const handleStorageChange = () => {
      if (!localStorage.getItem("token") && !window.location.pathname.startsWith("/superadmin")) {
        const pathSegments = window.location.pathname.split("/");
        const slug = pathSegments[1];
        if (slug && slug !== "login") {
          window.location.href = `/${slug}/login`;
        } else {
          window.location.href = "/";
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      activityEvents.forEach(event => window.removeEventListener(event, updateActivity));
      clearInterval(interval);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  return (
    <SocketProvider userId={user?._id}>
      <TargetSocketProvider userId={user?._id}>
      <FreeTrialProvider userId={user?._id}>
      <NotificationProvider>
        <BrowserRouter>
          <div className="min-h-screen">
            <TrialReminderBanner />
            <Routes>
              {/* PUBLIC */}
              <Route path="/" element={<SuperAdminLogin />} />
              <Route path="/login" element={<SuperAdminLogin />} />
              <Route path="/:tenantSlug/login" element={<Login />} />
              <Route path="/:tenantSlug/upgrade" element={<UpgradePlan />} />
              <Route path="/:tenantSlug/plans" element={<ViewPlans />} />
              <Route path="/contact" element={<WebsiteContactForm />} />
              <Route path="/:tenantSlug/contact" element={<WebsiteContactForm />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="/reset-password/:token" element={<ResetPassword />} />
              <Route path="/:tenantSlug/reset-password/:token" element={<ResetPassword />} />
              <Route path="/integrations/facebook/callback"   element={<FacebookCallback />} />
              <Route path="/integrations/linkedin/callback"   element={<LinkedInCallback />} />
              <Route path="/integrations/whatsapp/callback"  element={<WhatsAppCallback />} />
              <Route path="/integrations/instagram/callback" element={<InstagramCallback />} />

                  {/* SUPERADMIN PORTAL */}
                  <Route path="/superadmin/login" element={<Navigate to="/" replace />} />
                  <Route path="/superadmin" element={<SuperAdminRoute />}>
                    <Route element={<SuperAdminLayout />}>
                      <Route index element={<Navigate to="dashboard" replace />} />

                      <Route element={<SuperAdminRoute permission="dashboard" />}>
                        <Route path="dashboard" element={<SuperAdminDashboard />} />
                      </Route>

                      <Route element={<SuperAdminRoute permission="tenants" />}>
                        <Route path="tenants" element={<SuperAdminTenants />} />
                        <Route path="tenants/:id" element={<TenantDetail />} />
                        <Route path="tenants/create" element={<CreateTenant />} />
                      </Route>

                      <Route element={<SuperAdminRoute permission="free_trials" />}>
                        <Route path="free-trials" element={<FreeTrialSignups />} />
                        <Route path="free-trials/:id" element={<FreeTrialSignupDetail />} />
                      </Route>

                      <Route element={<SuperAdminRoute permission="analysis" />}>
                        <Route path="analysis" element={<FreeTrialAnalysis />} />
                      </Route>

                      <Route element={<SuperAdminRoute permission="upgrade_requests" />}>
                        <Route path="upgrade-requests" element={<UpgradeRequests />} />
                      </Route>

                      <Route element={<SuperAdminRoute permission="support_tickets" />}>
                        <Route path="support-tickets" element={<SupportTickets />} />
                      </Route>

                      <Route element={<SuperAdminRoute permission="subscription_plans" />}>
                        <Route path="subscription-plans" element={<SubscriptionPlans />} />
                        <Route path="subscription-plans/create" element={<CreatePlan />} />
                        <Route path="subscription-plans/:id/edit" element={<EditPlan />} />
                        <Route path="subscription-plans/:id" element={<PlanDetail />} />
                      </Route>

                      <Route element={<SuperAdminRoute permission="settings" />}>
                        <Route path="settings" element={<SuperAdminSettings />} />
                      </Route>

                      <Route element={<SuperAdminRoute permission="admin_users" />}>
                        <Route path="admin-users" element={<SuperAdminUserRoles />} />
                      </Route>

                      <Route path="profile" element={<SuperAdminProfile />} />
                    </Route>
                  </Route>

                  {/* TENANT PORTAL (MULTI-TENANT ROUTING) */}
                  <Route path="/:tenantSlug" element={<PrivateRoute />}>
                    <Route element={<Layout isModalOpen={isModalOpen} />}>
                      <Route index element={<Navigate to="dashboard" replace />} />

                      {/* COMMON ROUTES */}
                      <Route element={<PrivateRoute permission="deal_analysis" planFeature="deal_analysis" />}>
                        <Route path="DealAnalysis" element={<DealIntelligenceDashboard />} />
                      </Route>
                      <Route element={<PrivateRoute permission="loss_analysis" planFeature="loss_analysis" />}>
                        <Route path="LossAnalysis" element={<LostDealAnalytics />} />
                        <Route path="leads/lead-loss-analysis" element={<LeadLossAnalytics />} />
                      </Route>
                      <Route element={<PrivateRoute permission="won_analysis" planFeature="won_analysis" />}>
                        <Route path="cltv/dashboard" element={<CLVDashboard />} />
                        <Route path="cltv/client/:companyName" element={<ClientCLVDetails />} />
                      </Route>
                      <Route element={<PrivateRoute permission="streak_leaderboard" />}>
                        <Route path="leaderboard" element={<AllStreakLeaderboard />} />
                      </Route>
                      <Route path="dashboard/notifications" element={<NotificationsPage />} />
                      <Route path="trash" element={<TrashPage />} />

                      {/* campaigns */}
                      <Route element={<PrivateRoute permission="email_campaigns" />}>
                        <Route path="mass-email" element={<MassEmail />} />
                        <Route path="create-email" element={<CreateEmail />} />
                        <Route path="create-email/:id" element={<CreateEmail />} />
                        <Route path="scheduled-emails" element={<ScheduledEmails />} />
                        <Route path="email-history" element={<EmailHistory />} />
                      </Route>

                      {/* PERMISSION CHECKED ROUTES */}
                      <Route element={<PrivateRoute permission="dashboard" />}>
                        <Route path="dashboard" element={<AdminDashboard />} />
                      </Route>

                      <Route element={<PrivateRoute permission="leads" planFeature="leads" />}>
                        <Route path="leads" element={<Leads />} />
                        <Route path="leads/view/:id" element={<ViewLead />} />
                        <Route path="leads/rejected" element={<RejectedLeads />} />
                      </Route>

                      <Route element={<PrivateRoute permission="create_lead" planFeature="leads" />}>
                        <Route path="createleads" element={<CreateLeads />} />
                      </Route>

                      <Route element={<PrivateRoute permission="deals_all" planFeature="deals_all" />}>
                        <Route path="deals" element={<AllDeals />} />
                        <Route path="deals/rejected" element={<RejectedDeals />} />
                      </Route>

                      {/* Document module */}
                      <Route element={<PrivateRoute permission="documents" planFeature="documents" />}>
                        <Route path="documents" element={<DocumentHub />} />
                      </Route>

                      <Route element={<PrivateRoute permission="create_deal" planFeature="deals_all" />}>
                        <Route path="createDeal" element={<CreateDeal />} />
                        <Route path="createDeal/:id" element={<CreateDeal />} />
                      </Route>

                      <Route element={<PrivateRoute permission="deals_pipeline" planFeature="deals_pipeline" />}>
                        <Route path="Pipelineview" element={<Pipeline_view />} />
                        <Route path="Pipelineview/:dealId?" element={<Pipeline_modal_view />} />
                      </Route>

                      <Route element={<PrivateRoute permission="proposal" planFeature="proposal" />}>
                        <Route path="proposal" element={<ProposalHead />} />
                        <Route path="proposal/sendproposal" element={<SendProposal />} />
                        <Route path="proposal/drafts" element={<DraftsPage />} />
                        <Route path="proposal/view/:id" element={<ViewProposal />} />
                      </Route>

                      <Route element={<PrivateRoute permission="invoices" planFeature="invoices" />}>
                        <Route path="invoices" element={<InvoiceHead />} />
                        <Route path="invoices/:id" element={<InvoiceView />} />
                      </Route>

                      {/* SALES INCENTIVES — own module (no "invoices" permission needed:
                          sales persons see their own, managers their team, the
                          "incentives" permission everything). The page itself checks access. */}
                      <Route element={<PrivateRoute planFeature="invoices" />}>
                        <Route path="incentives" element={<IncentivesList />} />
                        <Route path="incentives/:id" element={<IncentiveDetail />} />
                        <Route path="incentives/managers/:id" element={<ManagerIncentiveDetail />} />
                      </Route>

                      <Route element={<PrivateRoute permission="schedule_view" planFeature="schedule_view" />}>
                        <Route path="schedule" element={<ScheduleView />} />
                      </Route>

                      <Route element={<PrivateRoute permission="activities_list" />}>
                        <Route path="list" element={<Activity />} />
                      </Route>

                      <Route element={<PrivateRoute permission="users_roles" planFeature="users_roles" />}>
                        <Route path="user&roles" element={<UserManagement />} />
                      </Route>

                      {/* Device login approval + live location tracking — each
                      togglable per subscription plan by the superadmin. */}
                      <Route element={<PrivateRoute permission="users_roles" planFeature="device_login_requests" />}>
                        <Route path="device-requests" element={<DeviceRequests />} />
                      </Route>
                      <Route element={<PrivateRoute permission="users_roles" planFeature="live_tracking" />}>
                        <Route path="live-locations" element={<LiveLocations />} />
                      </Route>

                      <Route element={<PrivateRoute permission="reports" />}>
                        <Route path="team-analytics" element={<ReportsPage />} />
                      </Route>

                      <Route element={<PrivateRoute permission="email_chat" />}>
                        <Route path="emailchat" element={<EmailChat />} />
                      </Route>

                      <Route element={<PrivateRoute permission="settings" />}>
                        <Route path="settings" element={<Settings />} />
                      </Route>

                      <Route path="support" element={<Support />} />

                      {/* MESSAGES */}
                      <Route element={<PrivateRoute permission="messages" planFeature="messages" />}>
                        <Route path="messages" element={<MessagesPage />} />
                      </Route>
                      {/* TASKS & TARGETS */}
                      <Route element={<PrivateRoute permission="task_management" />}>
                        <Route path="task-management" element={<TaskManagement />} />
                      </Route>
                      <Route element={<PrivateRoute permission="assigned_tasks" />}>
                        <Route path="assigned-tasks" element={<AssignedTasks />} />
                      </Route>
                      <Route element={<PrivateRoute permission="target_management" />}>
                        <Route path="target-management" element={<TargetManagement />} />
                      </Route>
                      <Route element={<PrivateRoute permission="my_targets" />}>
                        <Route path="my-targets" element={<MyTargets />} />
                      </Route>
                      {/* MEETINGS */}
                      <Route element={<PrivateRoute permission="meetings" planFeature="meetings" />}>
                        <Route path="meetings" element={<Meetings />} />
                      </Route>

                      {/* PRODUCTS & SERVICES CATALOG (Unified, Product-only, Service-only) */}
                      <Route element={<PrivateRoute permission="products_services" planFeature="products_services" />}>
                        <Route path="catalog" element={<CatalogManagement mode="all" />} />
                        <Route path="products-catalog" element={<CatalogManagement mode="product" />} />
                        <Route path="services-catalog" element={<CatalogManagement mode="service" />} />
                      </Route>

                      {/* ASSETS MANAGEMENT */}
                      <Route element={<PrivateRoute permission="assets" planFeature="assets" />}>
                        <Route path="assets" element={<AssetsManagement />} />
                      </Route>

                      {/* GOOGLE INTEGRATION SETTINGS */}
                      <Route element={<PrivateRoute planFeature="google_meet_sync" />}>
                        <Route path="settings/google-integration" element={<GoogleIntegration />} />
                      </Route>

                      {/* INTEGRATIONS */}
                      <Route path="integrations" element={<Integrations />} />
                      <Route path="integrations/facebook/callback"   element={<FacebookCallback />} />
                      <Route path="integrations/linkedin/callback"   element={<LinkedInCallback />} />
                      <Route path="integrations/whatsapp/callback"  element={<WhatsAppCallback />} />
                      <Route path="integrations/instagram/callback" element={<InstagramCallback />} />

                      {/* WHATSAPP CHAT */}
                      <Route path="whatsapp" element={<WhatsAppChat />} />

                      {/* INSTAGRAM INBOX */}
                      <Route path="instagram" element={<InstagramInbox />} />

                      {/* FACEBOOK INBOX */}
                      <Route path="facebook" element={<FacebookInbox />} />
                    </Route>
                  </Route>

                  {/* LEGACY REDIRECT HANDLER (FALLBACKS TO PRESERVE EXISTING ABSOLUTE LINKS) */}
                  <Route element={<PrivateRoute />}>
                    <Route path="/dashboard" element={<div />} />
                    <Route path="/leads" element={<div />} />
                    <Route path="/leads/view/:id" element={<div />} />
                    <Route path="/createleads" element={<div />} />
                    <Route path="/deals" element={<div />} />
                    <Route path="/createDeal" element={<div />} />
                    <Route path="/createDeal/:id" element={<div />} />
                    <Route path="/Pipelineview" element={<div />} />
                    <Route path="/Pipelineview/:dealId?" element={<div />} />
                    <Route path="/proposal" element={<div />} />
                    <Route path="/proposal/sendproposal" element={<div />} />
                    <Route path="/proposal/drafts" element={<div />} />
                    <Route path="/proposal/view/:id" element={<div />} />
                    <Route path="/invoices" element={<div />} />
                    <Route path="/invoices/:id" element={<div />} />
                    <Route path="/incentives" element={<div />} />
                    <Route path="/incentives/:id" element={<div />} />
                    <Route path="/incentives/managers/:id" element={<div />} />
                    <Route path="/calendar" element={<div />} />
                    <Route path="/schedule" element={<div />} />
                    <Route path="/list" element={<div />} />
                    <Route path="/user&roles" element={<div />} />
                    <Route path="/team-analytics" element={<div />} />
                    <Route path="/emailchat" element={<div />} />
                    <Route path="/settings" element={<div />} />
                    <Route path="/DealAnalysis" element={<div />} />
                    <Route path="/LossAnalysis" element={<div />} />
                    <Route path="/cltv/dashboard" element={<div />} />
                    <Route path="/cltv/client/:companyName" element={<div />} />
                    <Route path="/leaderboard" element={<div />} />
                    <Route path="/dashboard/notifications" element={<div />} />
                    <Route path="/task-management" element={<div />} />
                    <Route path="/assigned-tasks" element={<div />} />
                    <Route path="/target-management" element={<div />} />
                    <Route path="/my-targets" element={<div />} />
                    <Route path="/mass-email" element={<div />} />
                    <Route path="/create-email" element={<div />} />
                    <Route path="/create-email/:id" element={<div />} />
                    <Route path="/scheduled-emails" element={<div />} />
                    <Route path="/email-history" element={<div />} />
                    <Route path="/meetings" element={<div />} />
                  </Route>
            </Routes>
            {/* The only toast container: react-toastify 11 keeps one per container id, so a
                second page-level container unmounting would silently disable this one. */}
            <ToastContainer position="top-right" autoClose={3000} />
          </div>
        </BrowserRouter>
      </NotificationProvider>
      </FreeTrialProvider>
      </TargetSocketProvider>
    </SocketProvider>
  );
}

export default App;