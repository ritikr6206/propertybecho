import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { FavoritesProvider } from './context/FavoritesContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import AdminLayout from './layouts/AdminLayout';

// Pages
import HomePage from './pages/HomePage';
import PropertiesPage from './pages/PropertiesPage';
import PropertyDetailsPage from './pages/PropertyDetailsPage';
import CreatePropertyPage from './pages/CreatePropertyPage';
import MyPropertiesPage from './pages/MyPropertiesPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import FavoritesPage from './pages/FavoritesPage';
import MyOffersPage from './pages/MyOffersPage';
import PropertyOffersPage from './pages/PropertyOffersPage';
import OfferDetailsPage from './pages/OfferDetailsPage';
import ChatsPage from './pages/ChatsPage';
import ChatDetailsPage from './pages/ChatDetailsPage';
import SubmitVerificationPage from './pages/SubmitVerificationPage';
import MyVerificationsPage from './pages/MyVerificationsPage';
import RentalApplicationPage from './pages/RentalApplicationPage';
import MyRentalApplicationsPage from './pages/MyRentalApplicationsPage';
import PropertyApplicationsPage from './pages/PropertyApplicationsPage';
import ApplicationDetailsPage from './pages/ApplicationDetailsPage';
import TenantApplicationDetailsPage from './pages/TenantApplicationDetailsPage';
import NotificationsPage from './pages/NotificationsPage';
import MapSearchPage from './pages/MapSearchPage';
import MessagesPage from './pages/MessagesPage';
import MyTransactionsPage from './pages/MyTransactionsPage';
import TransactionDetailsPage from './pages/TransactionDetailsPage';

// Admin Pages
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminPropertiesPage from './pages/admin/AdminPropertiesPage';
import AdminVerificationsPage from './pages/admin/AdminVerificationsPage';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage';
import AdminLogsPage from './pages/admin/AdminLogsPage';
import AdminRentalApplicationsPage from './pages/admin/AdminRentalApplicationsPage';
import AdminFraudReportsPage from './pages/admin/AdminFraudReportsPage';
import AdminFraudReportDetailPage from './pages/admin/AdminFraudReportDetailPage';

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <FavoritesProvider>
        <Router>
          <Routes>
            {/* Admin Routes with dedicated Layout */}
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="properties" element={<AdminPropertiesPage />} />
                <Route path="verifications" element={<AdminVerificationsPage />} />
                <Route path="analytics" element={<AdminAnalyticsPage />} />
                <Route path="logs" element={<AdminLogsPage />} />
                <Route path="rentals" element={<AdminRentalApplicationsPage />} />
                <Route path="fraud-reports" element={<AdminFraudReportsPage />} />
                <Route path="fraud-reports/:id" element={<AdminFraudReportDetailPage />} />
              </Route>
            </Route>

            {/* Main Application Routes */}
            <Route path="/" element={<Layout />}>
              {/* Public Routes */}
              <Route index element={<HomePage />} />
              <Route path="properties" element={<PropertiesPage />} />
              <Route path="properties/:id" element={<PropertyDetailsPage />} />
              <Route path="map-search" element={<MapSearchPage />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />
              
              {/* Protected Routes */}
              <Route element={<ProtectedRoute />}>
                <Route path="properties/create" element={<CreatePropertyPage />} />
                <Route path="my-properties" element={<MyPropertiesPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="favorites" element={<FavoritesPage />} />
                <Route path="my-offers" element={<MyOffersPage />} />
                <Route path="property-offers" element={<PropertyOffersPage />} />
                <Route path="offers/:id" element={<OfferDetailsPage />} />
                <Route path="messages" element={<MessagesPage />} />
                <Route path="chats" element={<Navigate to="/messages" replace />} />
                <Route path="chats/:id" element={<ChatDetailsPage />} />
                <Route path="properties/:id/verify" element={<SubmitVerificationPage />} />
                <Route path="my-verifications" element={<MyVerificationsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="rentals/apply/:propertyId" element={<RentalApplicationPage />} />
                <Route path="rentals/my-applications" element={<MyRentalApplicationsPage />} />
                <Route path="rentals/my-applications/:applicationId" element={<TenantApplicationDetailsPage />} />
                <Route path="rentals/property/:propertyId" element={<PropertyApplicationsPage />} />
                <Route path="rentals/application/:applicationId" element={<ApplicationDetailsPage />} />
                <Route path="transactions" element={<MyTransactionsPage />} />
                <Route path="transactions/:id" element={<TransactionDetailsPage />} />
              </Route>
            </Route>
          </Routes>
        </Router>
        </FavoritesProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
