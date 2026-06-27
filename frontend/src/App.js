import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import './styles/globals.css';
import useAuthStore from './context/authStore';
import useNotificationStore from './context/notificationStore';
import { getSocket, initSocket } from './services/socket';
import useBusinessStore from './context/businessStore';

// Lazy pages
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const OwnerDashboard = lazy(() => import('./pages/owner/OwnerDashboard'));
const BusinessDashboard = lazy(() => import('./pages/business/BusinessDashboard'));
const POSPage = lazy(() => import('./pages/pos/POSPage'));
const KitchenPage = lazy(() => import('./pages/kitchen/KitchenPage'));
const StorePage = lazy(() => import('./pages/store/StorePage'));
const AnalyticsPage = lazy(() => import('./pages/analytics/AnalyticsPage'));
const TablesPage = lazy(() => import('./pages/business/TablesPage'));
const ProductsPage = lazy(() => import('./pages/business/ProductsPage'));
const StaffPage = lazy(() => import('./pages/business/StaffPage'));
const RecipesPage = lazy(() => import('./pages/business/RecipesPage'));
const OrdersPage = lazy(() => import('./pages/business/OrdersPage'));
const SettingsPage = lazy(() => import('./pages/business/SettingsPage'));

// Route guard
const ProtectedRoute = ({ children, roles }) => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role)) return <Navigate to="/dashboard" replace />;
  return children;
};

const PublicRoute = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
};

// Loading fallback
const PageLoader = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-primary)' }}>
    <div className="spinner spinner-lg" />
  </div>
);

function App() {
  const { isAuthenticated, user } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const { setActiveBusiness, activeBusiness } = useBusinessStore();

  // Initialize socket and listen for real-time events
  useEffect(() => {
    if (isAuthenticated && user) {
      const socket = initSocket();
      
      if (user.business) {
        const businessId = user.business?._id || user.business;
        socket.emit('join_business', { businessId, userId: user._id, role: user.role });
      }

      // Global socket event listeners
      socket.on('new_order', ({ order, notification }) => {
        if (notification) addNotification(notification);
      });

      socket.on('waiter_call', ({ call, notification }) => {
        if (notification) addNotification(notification);
      });

      socket.on('inventory_alert', ({ itemName, quantity }) => {
        addNotification({
          type: 'low_stock',
          title: 'Low Stock',
          message: `${itemName}: only ${quantity} remaining`,
          priority: 'high',
          createdAt: new Date()
        });
      });

      socket.on('payment_success', ({ orderNumber, amount }) => {
        addNotification({
          type: 'payment_received',
          title: 'Payment Received',
          message: `₦${amount?.toLocaleString()} for ${orderNumber}`,
          priority: 'normal',
          createdAt: new Date()
        });
      });

      return () => {
        socket.off('new_order');
        socket.off('waiter_call');
        socket.off('inventory_alert');
        socket.off('payment_success');
      };
    }
  }, [isAuthenticated, user]);

  return (
    <Router>
      <Toaster
        position="top-right"
        toastOptions={{ duration: 3000 }}
      />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />

          {/* Owner routes */}
          <Route path="/dashboard" element={<ProtectedRoute><OwnerDashboard /></ProtectedRoute>} />
          <Route path="/business/:businessId" element={<ProtectedRoute><BusinessDashboard /></ProtectedRoute>} />
          <Route path="/business/:businessId/orders" element={<ProtectedRoute><OrdersPage /></ProtectedRoute>} />
          <Route path="/business/:businessId/products" element={<ProtectedRoute><ProductsPage /></ProtectedRoute>} />
          <Route path="/business/:businessId/tables" element={<ProtectedRoute><TablesPage /></ProtectedRoute>} />
          <Route path="/business/:businessId/staff" element={<ProtectedRoute><StaffPage /></ProtectedRoute>} />
          <Route path="/business/:businessId/recipes" element={<ProtectedRoute><RecipesPage /></ProtectedRoute>} />
          <Route path="/business/:businessId/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
          <Route path="/business/:businessId/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

          {/* Operational screens */}
          <Route path="/pos/:businessId" element={<ProtectedRoute><POSPage /></ProtectedRoute>} />
          <Route path="/kitchen/:businessId" element={
            <ProtectedRoute roles={['owner', 'manager', 'kitchen_staff']}>
              <KitchenPage />
            </ProtectedRoute>
          } />
          <Route path="/store/:businessId" element={
            <ProtectedRoute roles={['owner', 'manager', 'store_staff']}>
              <StorePage />
            </ProtectedRoute>
          } />
          <Route path="/analytics/:businessId" element={
            <ProtectedRoute roles={['owner', 'manager']}>
              <AnalyticsPage />
            </ProtectedRoute>
          } />

          {/* Redirect */}
          <Route path="/" element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
