import React, { useState, useEffect } from 'react';
import { AppHeader } from './components/layout/AppHeader';
import { AppSidebar } from './components/layout/AppSidebar';
import { DesignSystemPreview } from './views/DesignSystemPreview';
import { PublicWebsite } from './views/PublicWebsite';
import { PrivacyPolicyView } from './views/PrivacyPolicyView';
import { TermsAndConditionsView } from './views/TermsAndConditionsView';
import { UserManualsView } from './views/UserManualsView';
import { LoginPage, JWT_AUTH } from './views/LoginPage';
import { DistributorPortal } from './views/DistributorPortal';
import { SalesOperatorTerminal } from './views/SalesOperatorTerminal';
import { VendorPortal } from './views/VendorPortal';
import { AdminDashboard } from './views/AdminDashboard';
import { AuthAPI, PromotionAPI, SettingsAPI } from './services/api';
import { updateCompanyInfoCache, subscribeCompanyInfo } from './config/companyInfo';
import { ROLES } from './config/roles';
import { ToastProvider } from './context/ToastContext';
import './styles/tokens.css';
import './styles/base.css';

// Master Route Definitions for Every Menu and Submenu in the Platform
export const ROUTES = [
  // Admin Routes
  // Admin Routes - Product Master & Catalogue Sub-Routes
  { path: '/admin', role: 'admin', tab: 'admin_dashboard', exact: true, title: 'Master Plant & Operations Dashboard', crumbs: [] },
  { path: '/admin/dashboard', role: 'admin', tab: 'admin_dashboard', title: 'Master Plant & Operations Dashboard', crumbs: [] },
  { path: '/admin/products', role: 'admin', tab: 'admin_products_master', aliases: ['/admin/products/master', '/admin/catalogue', '/admin/catalog', '/admin/master-data'], title: 'Master Data Configuration & Catalogue Matrix', crumbs: [] },
  { path: '/admin/products/categories', role: 'admin', tab: 'admin_products_categories', aliases: ['/admin/categories'], title: 'Product Categories & Industry Classifications', crumbs: [] },
  { path: '/admin/products/packsizes', role: 'admin', tab: 'admin_products_packsizes', aliases: ['/admin/packsizes', '/admin/pack-sizes'], title: 'Master Pack Sizes & Packaging Variants', crumbs: [] },
  { path: '/admin/products/compliance', role: 'admin', tab: 'admin_products_compliance', aliases: ['/admin/compliance', '/admin/standards'], title: 'ISO 22241 & BIS Quality Compliance', crumbs: [] },
  { path: '/admin/products/territories', role: 'admin', tab: 'admin_products_territories', aliases: ['/admin/territories', '/admin/regions'], title: 'Master States & Regional Territories (DB)', crumbs: [] },
  { path: '/admin/products/depots', role: 'admin', tab: 'admin_products_depots', aliases: ['/admin/depots-config', '/admin/stations'], title: 'Master Dispensing Depots & Hub Stations (DB)', crumbs: [] },
  { path: '/admin/pricing', role: 'admin', tab: 'admin_prices', aliases: ['/admin/prices', '/admin/pricing-engine'], title: 'Pricing Engine & Wholesale Matrix', crumbs: [] },
  { path: '/admin/offers', role: 'admin', tab: 'admin_offers', aliases: ['/admin/promotions', '/admin/deals'], title: 'Offers, Promotions & Broadcast Deals', crumbs: [] },
  { path: '/admin/distributors', role: 'admin', tab: 'admin_distributors', aliases: ['/admin/partners', '/admin/b2b'], title: 'Authorized B2B Distributor Accounts & KYC', crumbs: [] },
  { path: '/admin/operators', role: 'admin', tab: 'admin_operators', aliases: ['/admin/staff', '/admin/users'], title: 'Plant & Depot Sales Operator Terminals', crumbs: [] },
  { path: '/admin/vendors', role: 'admin', tab: 'admin_vendors', aliases: ['/admin/vendor-approvals'], title: 'Vendor Accounts & Approvals', crumbs: [] },
  { path: '/admin/vendor-entries', role: 'admin', tab: 'admin_vendor_entries', aliases: ['/admin/vendor-sales', '/admin/vendor-purchases'], title: 'Vendor Sales & Purchase Entries', crumbs: [] },
  { path: '/admin/inventory', role: 'admin', tab: 'admin_inventory', aliases: ['/admin/stock', '/admin/depots'], title: 'Multi-Hub Depot Inventory & Batch Allocations', crumbs: [] },
  { path: '/admin/sales', role: 'admin', tab: 'admin_sales', aliases: ['/admin/invoices', '/admin/billing', '/admin/pos-invoices'], title: 'Direct Sales & POS Invoices Register', crumbs: [] },
  { path: '/admin/enquiries', role: 'admin', tab: 'admin_inquiries', aliases: ['/admin/inquiries', '/admin/leads'], title: 'Commercial Customer Enquiries & Bulk Leads', crumbs: [] },
  { path: '/admin/reports', role: 'admin', tab: 'admin_reports', aliases: ['/admin/analytics', '/admin/stats'], title: 'Reports, Analytics & Financial Intelligence', crumbs: [] },
  { path: '/admin/settings', role: 'admin', tab: 'admin_settings', aliases: ['/admin/company-settings', '/admin/gst-settings'], title: 'Company, GST & Invoice Settings', crumbs: [] },

  // Distributor Routes
  { path: '/distributor', role: 'distributor', tab: 'dist_dashboard', exact: true, title: 'B2B Distributor Operations Portal', crumbs: [] },
  { path: '/distributor/dashboard', role: 'distributor', tab: 'dist_dashboard', title: 'B2B Distributor Operations Portal', crumbs: [] },
  { path: '/distributor/catalog', role: 'distributor', tab: 'dist_catalog', aliases: ['/distributor/catalogue', '/distributor/products'], title: 'Products', crumbs: [] },
  { path: '/distributor/pricelist', role: 'distributor', tab: 'dist_pricelist', aliases: ['/distributor/prices'], title: 'Download Official GST Price List', crumbs: [] },
  { path: '/distributor/orders', role: 'distributor', tab: 'dist_orders', aliases: ['/distributor/history', '/distributor/inquiries'], title: 'Order Placement & Purchase History', crumbs: [] },
  { path: '/distributor/kyc', role: 'distributor', tab: 'dist_kyc', aliases: ['/distributor/profile'], title: 'Distributor Profile & KYC Compliance', crumbs: [] },
  { path: '/distributor/ledger', role: 'distributor', tab: 'dist_ledger', aliases: ['/distributor/statement', '/distributor/credit'], title: 'Credit Ledger & Statement', crumbs: [] },

  // Sales Operator / POS Routes
  { path: '/operator', role: 'operator', tab: 'pos_billing', exact: true, title: 'Sales Operator Direct Billing Terminal', crumbs: [] },
  { path: '/operator/pos', role: 'operator', tab: 'pos_billing', aliases: ['/pos', '/operator/billing'], title: 'Sales Operator Direct Billing Terminal', crumbs: [] },
  { path: '/operator/stock', role: 'operator', tab: 'stock_check', aliases: ['/operator/inventory'], title: 'Live Depot Stock Verification', crumbs: [] },
  { path: '/operator/sales', role: 'operator', tab: 'sales_history', aliases: ['/operator/invoices', '/operator/history'], title: 'POS Invoices & Dispensing Records', crumbs: [] },
  { path: '/operator/shift', role: 'operator', tab: 'shift_summary', aliases: ['/operator/summary'], title: 'Shift Summary & Cash Collection', crumbs: [] },

  // Vendor Portal Routes
  { path: '/vendor', role: 'vendor', tab: 'vendor_purchase', exact: true, title: 'Vendor Purchase & Sales Portal', crumbs: [] },
  { path: '/vendor/purchase', role: 'vendor', tab: 'vendor_purchase', aliases: ['/vendor/purchases'], title: 'Vendor Purchase Entry', crumbs: [] },
  { path: '/vendor/sales', role: 'vendor', tab: 'vendor_sales', aliases: ['/vendor/pos'], title: 'Vendor Sales Entry', crumbs: [] },
  { path: '/vendor/history', role: 'vendor', tab: 'vendor_history', aliases: ['/vendor/entries'], title: 'Vendor Entry History', crumbs: [] },

  // Design System Routes
  { path: '/design-system', role: 'design_system', tab: 'ds_preview', exact: true, title: 'UltraBlue+ Master Design System & Token Architecture', crumbs: [] },
  { path: '/design-system/preview', role: 'design_system', tab: 'ds_preview', aliases: ['/tokens'], title: 'Master Design System & Section 45 Preview', crumbs: [] },
  { path: '/design-system/colors', role: 'design_system', tab: 'ds_colors', title: 'Color Tokens & 60/30/10 Ratio Architecture', crumbs: [] },
  { path: '/design-system/components', role: 'design_system', tab: 'ds_components', title: 'Standardized Component Primitives & UI Atoms', crumbs: [] },
  { path: '/design-system/feedback', role: 'design_system', tab: 'ds_feedback', title: 'Feedback, Skeleton & Error State Guidelines', crumbs: [] },

  // Login
  { path: '/login', role: 'login', tab: 'login', aliases: ['/signin', '/register', '/auth'], title: 'Enterprise Security Portal Login', crumbs: [] },

  // Privacy Policy
  { path: '/privacy-policy', role: 'privacy', tab: 'privacy_policy', aliases: ['/privacy'], title: 'Privacy Policy', crumbs: [] },

  // Terms & Conditions
  { path: '/terms-and-conditions', role: 'terms', tab: 'terms_and_conditions', aliases: ['/terms', '/terms-of-service'], title: 'Terms & Conditions', crumbs: [] },

  // User Manuals & Documentation
  { path: '/user-manuals', role: 'user_manuals', tab: 'user_manuals', aliases: ['/manuals', '/docs', '/documentation', '/help'], title: 'UltraBlue+ User Manuals & Documentation', crumbs: [] },

  // Public Website
  { path: '/', role: 'public', tab: 'public_home', aliases: ['/home', '/index.html'], title: 'UltraBlue+ Genuine DEF & Industrial Lubricants', crumbs: [] }
];

export const matchRoute = (pathname) => {
  const clean = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';

  // 1. Direct path match
  const exact = ROUTES.find(r => r.path.toLowerCase() === clean);
  if (exact) return exact;

  // 2. Alias match
  const alias = ROUTES.find(r => r.aliases && r.aliases.some(a => a.toLowerCase() === clean));
  if (alias) return alias;

  // 3. Prefix match for specific subroutes
  const prefix = ROUTES.find(r => clean.startsWith(r.path.toLowerCase()) && r.path !== '/');
  if (prefix) return prefix;

  // 4. Fallback keyword matching
  if (clean.includes('admin') || clean.includes('dashboard')) return ROUTES.find(r => r.tab === 'admin_dashboard');
  if (clean.includes('distributor') || clean.includes('portal')) return ROUTES.find(r => r.tab === 'dist_catalog');
  if (clean.includes('operator') || clean.includes('pos')) return ROUTES.find(r => r.tab === 'pos_billing');
  if (clean.includes('vendor')) return ROUTES.find(r => r.tab === 'vendor_purchase');
  if (clean.includes('design') || clean.includes('token')) return ROUTES.find(r => r.tab === 'ds_preview');
  if (clean.includes('login') || clean.includes('signin')) return ROUTES.find(r => r.tab === 'login');

  return ROUTES[ROUTES.length - 1]; // Public Website
};

export const getRouteForTab = (tabKey, role = null) => {
  if (tabKey) {
    let normalized = tabKey;
    if (normalized === 'admin_products' || normalized === 'products') normalized = 'admin_products_master';
    if (normalized === 'admin_pricing' || normalized === 'pricing') normalized = 'admin_prices';
    if (normalized === 'admin_inventory' || normalized === 'inventory') normalized = 'admin_inventory';
    if (normalized === 'admin_sales' || normalized === 'sales') normalized = 'admin_sales';
    if (normalized === 'admin_reports' || normalized === 'reports') normalized = 'admin_reports';

    const found = ROUTES.find(r => r.tab === normalized);
    if (found) return found;
  }
  if (role) {
    const foundByRole = ROUTES.find(r => r.role === role);
    if (foundByRole) return foundByRole;
  }
  return ROUTES[0];
};

// Helper to check if a route requires an authenticated user
export const isProtectedRoute = (route) => {
  if (!route) return false;
  return route.role === ROLES.ADMIN || route.role === ROLES.OPERATOR || route.role === ROLES.DISTRIBUTOR || route.role === ROLES.VENDOR;
};

// Helper to check if an authenticated user is authorized for a specific route
export const isAuthorizedForRoute = (user, route) => {
  if (!isProtectedRoute(route)) return true;
  if (!user) return false;
  // Admin has full access to supervise all platform portals
  if (user.role === ROLES.ADMIN) return true;
  // Operator can only access operator routes
  if (user.role === ROLES.OPERATOR) return route.role === ROLES.OPERATOR;
  // Distributor can only access distributor routes
  if (user.role === ROLES.DISTRIBUTOR) return route.role === ROLES.DISTRIBUTOR;
  // Vendor can only access vendor routes
  if (user.role === ROLES.VENDOR) return route.role === ROLES.VENDOR;
  return false;
};

// Helper to resolve safe default route for a user role
export const getDefaultRouteForRole = (role) => {
  if (role === ROLES.ADMIN) return getRouteForTab('admin_dashboard', ROLES.ADMIN);
  if (role === ROLES.OPERATOR) return getRouteForTab('pos_billing', ROLES.OPERATOR);
  if (role === ROLES.DISTRIBUTOR) return getRouteForTab('dist_dashboard', ROLES.DISTRIBUTOR);
  if (role === ROLES.VENDOR) return getRouteForTab('vendor_purchase', ROLES.VENDOR);
  return matchRoute('/');
};

function AppContent() {
  const [authUser, setAuthUser] = useState(() => {
    const session = JWT_AUTH.getSession();
    return session ? session.user : null;
  });

  // Calculate safe initial route ensuring protected routes require valid authentication
  const getResolvedInitialRoute = () => {
    const rawRoute = matchRoute(window.location.pathname);
    const session = JWT_AUTH.getSession();
    const user = session ? session.user : null;

    // 1. If accessing a protected route without being logged in -> REDIRECT TO /login
    if (isProtectedRoute(rawRoute) && !user) {
      try {
        sessionStorage.setItem('ub_redirect_after_login', window.location.pathname);
      } catch (e) { }
      window.history.replaceState({ role: 'login', tab: 'login' }, '', '/login');
      return matchRoute('/login');
    }

    // 2. If logged in but attempting to access an unauthorized route -> redirect to authorized portal
    if (isProtectedRoute(rawRoute) && user && !isAuthorizedForRoute(user, rawRoute)) {
      const fallback = getDefaultRouteForRole(user.role);
      window.history.replaceState({ role: fallback.role, tab: fallback.tab }, '', fallback.path);
      return fallback;
    }

    // 3. If logged in and directly visiting /login -> redirect to authorized portal
    if (rawRoute.role === 'login' && user) {
      const fallback = getDefaultRouteForRole(user.role);
      window.history.replaceState({ role: fallback.role, tab: fallback.tab }, '', fallback.path);
      return fallback;
    }

    return rawRoute;
  };

  const initialRoute = getResolvedInitialRoute();
  const [currentRole, setCurrentRole] = useState(initialRoute.role);
  const [activeTab, setActiveTab] = useState(initialRoute.tab);
  const [currentRouteInfo, setCurrentRouteInfo] = useState(initialRoute);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  // Extract intended role for login screen if redirected from a specific portal
  const getLoginTargetRole = () => {
    try {
      const savedPath = sessionStorage.getItem('ub_redirect_after_login');
      if (savedPath) {
        const targetRoute = matchRoute(savedPath);
        if (targetRoute?.role && targetRoute.role !== 'login' && targetRoute.role !== 'public' && targetRoute.role !== 'privacy') {
          return targetRoute.role;
        }
      }
    } catch (e) { }
    return ROLES.DISTRIBUTOR;
  };

  // Synchronize route metadata whenever role or tab changes
  useEffect(() => {
    const matched = getRouteForTab(activeTab, currentRole);
    setCurrentRouteInfo(matched);
    if (matched && matched.title) {
      document.title = `${matched.title} | UltraBlue+`;
    }
  }, [currentRole, activeTab]);

  // Fetch live active promotions / broadcast announcements
  useEffect(() => {
    PromotionAPI.getAll()
      .then(promos => {
        if (Array.isArray(promos) && promos.length > 0) {
          setNotifications(promos.map(p => ({
            id: p.id,
            title: p.title,
            message: p.description,
            type: 'PROMO',
            time: p.discount_percent || 'Active Offer',
            read: false
          })));
        }
      })
      .catch(() => setNotifications([]));
  }, []);

  // Restore authenticated session on mount and refresh user profile (e.g. reassigned hub/status) from DB
  const [, setCompanyVersion] = useState(0);

  useEffect(() => {
    const unsubscribe = subscribeCompanyInfo(() => setCompanyVersion((v) => v + 1));
    SettingsAPI.getCompany()
      .then((data) => {
        if (data) updateCompanyInfoCache(data);
      })
      .catch(() => {});
    return unsubscribe;
  }, []);

  useEffect(() => {
    const session = JWT_AUTH.getSession();
    if (session && session.user) {
      setAuthUser(session.user);
      if (session.token) {
        AuthAPI.verifyToken(session.token)
          .then(freshUser => {
            if (freshUser) {
              const mergedUser = { ...session.user, ...freshUser };
              JWT_AUTH.saveSession(session.token, mergedUser);
              setAuthUser(mergedUser);
            }
          })
          .catch(() => {});
      }
    }
  }, []);

  // Handle browser Back & Forward buttons (PopState) with strict route protection
  useEffect(() => {
    const onPopState = () => {
      const route = matchRoute(window.location.pathname);
      const session = JWT_AUTH.getSession();
      const user = session ? session.user : null;

      if (isProtectedRoute(route)) {
        if (!user) {
          try {
            sessionStorage.setItem('ub_redirect_after_login', window.location.pathname);
          } catch (e) { }
          window.history.replaceState({ role: 'login', tab: 'login' }, '', '/login');
          setCurrentRole('login');
          setActiveTab('login');
          setCurrentRouteInfo(matchRoute('/login'));
          setIsMobileSidebarOpen(false);
          return;
        }

        if (!isAuthorizedForRoute(user, route)) {
          const fallback = getDefaultRouteForRole(user.role);
          window.history.replaceState({ role: fallback.role, tab: fallback.tab }, '', fallback.path);
          setCurrentRole(fallback.role);
          setActiveTab(fallback.tab);
          setCurrentRouteInfo(fallback);
          setIsMobileSidebarOpen(false);
          return;
        }
      }

      setCurrentRole(route.role);
      setActiveTab(route.tab);
      setCurrentRouteInfo(route);
      setIsMobileSidebarOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Switch tab with instant URL pushState update and route protection
  const handleTabChange = (newTab, updateUrl = true) => {
    const route = getRouteForTab(newTab);
    const session = JWT_AUTH.getSession();
    const user = session ? session.user : authUser;

    if (isProtectedRoute(route)) {
      if (!user) {
        try {
          sessionStorage.setItem('ub_redirect_after_login', route.path);
        } catch (e) { }
        window.history.replaceState({ role: 'login', tab: 'login' }, '', '/login');
        setCurrentRole('login');
        setActiveTab('login');
        setCurrentRouteInfo(matchRoute('/login'));
        setIsMobileSidebarOpen(false);
        return;
      }

      if (!isAuthorizedForRoute(user, route)) {
        return; // Prevent unauthorized role escalation
      }
    }

    setActiveTab(route.tab);
    setCurrentRole(route.role);
    setCurrentRouteInfo(route);
    setIsMobileSidebarOpen(false);

    if (updateUrl && window.location.pathname !== route.path) {
      window.history.pushState({ role: route.role, tab: route.tab }, '', route.path);
    }
  };

  // Role switch handler
  const handleRoleChange = (newRole, updateUrl = true) => {
    let defaultTab = 'public_home';
    if (newRole === ROLES.ADMIN) defaultTab = 'admin_dashboard';
    else if (newRole === ROLES.DISTRIBUTOR) defaultTab = 'dist_dashboard';
    else if (newRole === ROLES.OPERATOR) defaultTab = 'pos_billing';
    else if (newRole === ROLES.VENDOR) defaultTab = 'vendor_purchase';
    else if (newRole === 'design_system') defaultTab = 'ds_preview';
    else if (newRole === 'login') defaultTab = 'login';
    else if (newRole === 'privacy') defaultTab = 'privacy_policy';
    else if (newRole === 'terms') defaultTab = 'terms_and_conditions';
    else if (newRole === 'user_manuals') defaultTab = 'user_manuals';
    else if (newRole === 'public') defaultTab = 'public_home';

    handleTabChange(defaultTab, updateUrl);
  };

  const handleLoginSuccess = (role, user) => {
    setAuthUser(user);

    let targetRoute = null;
    try {
      const savedPath = sessionStorage.getItem('ub_redirect_after_login');
      if (savedPath) {
        sessionStorage.removeItem('ub_redirect_after_login');
        const candidate = matchRoute(savedPath);
        if (candidate && isAuthorizedForRoute(user, candidate)) {
          targetRoute = candidate;
        }
      }
    } catch (e) { }

    if (targetRoute) {
      setActiveTab(targetRoute.tab);
      setCurrentRole(targetRoute.role);
      setCurrentRouteInfo(targetRoute);
      window.history.replaceState({ role: targetRoute.role, tab: targetRoute.tab }, '', targetRoute.path);
    } else {
      handleRoleChange(role);
    }
  };

  const handleLogout = () => {
    JWT_AUTH.clearSession();
    setAuthUser(null);
    try {
      sessionStorage.removeItem('ub_redirect_after_login');
    } catch (e) { }
    window.history.pushState({ role: 'public', tab: 'public_home' }, '', '/');
    setCurrentRole('public');
    setActiveTab('public_home');
    setCurrentRouteInfo(matchRoute('/'));
  };

  const getBreadcrumbs = () => {
    return currentRouteInfo?.crumbs || ['UltraBlue+', 'Ayush Green Energy', 'Portal'];
  };

  const getPageTitle = () => {
    return currentRouteInfo?.title || 'Admin Command Center & Multi-Hub Matrix';
  };

  // 1. If in Dedicated Login Page Mode
  if (currentRole === 'login') {
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        onBackToWebsite={() => handleRoleChange('public')}
        initialRole={getLoginTargetRole()}
      />
    );
  }

  // 1b. If in Privacy Policy Page Mode
  if (currentRole === 'privacy') {
    return <PrivacyPolicyView onBack={() => handleRoleChange('public')} />;
  }

  // 1b-2. If in Terms & Conditions Page Mode
  if (currentRole === 'terms') {
    return <TermsAndConditionsView onBack={() => handleRoleChange('public')} />;
  }

  // 1c. If in User Manuals Page Mode
  if (currentRole === 'user_manuals') {
    return (
      <UserManualsView
        onBack={() => handleRoleChange('public')}
        onLoginClick={() => handleRoleChange('login')}
      />
    );
  }

  // 2. If in Public Website mode, render clean dedicated website
  if (currentRole === 'public') {
    return (
      <div className="public-site-wrapper" style={{ minHeight: '100vh', backgroundColor: 'var(--bg-app)' }}>
        <PublicWebsite
          onLoginClick={() => handleRoleChange('login')}
          onDistributorLoginClick={() => {
            try { sessionStorage.setItem('ub_redirect_after_login', '/distributor/dashboard'); } catch (e) { }
            handleRoleChange('login');
          }}
          onOperatorLoginClick={() => {
            try { sessionStorage.setItem('ub_redirect_after_login', '/operator/pos'); } catch (e) { }
            handleRoleChange('login');
          }}
          onAdminLoginClick={() => {
            try { sessionStorage.setItem('ub_redirect_after_login', '/admin/dashboard'); } catch (e) { }
            handleRoleChange('login');
          }}
          onPrivacyClick={() => handleRoleChange('privacy')}
          onTermsClick={() => handleRoleChange('terms')}
          onUserManualsClick={() => handleRoleChange('user_manuals')}
        />
      </div>
    );
  }

  // 3. Fallback Security Guard: If accessing any protected route without authentication, redirect to LoginPage
  if (isProtectedRoute(currentRouteInfo) && !authUser) {
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        onBackToWebsite={() => handleRoleChange('public')}
        initialRole={getLoginTargetRole()}
      />
    );
  }

  // 3. Authenticated Internal Portals Layout (Admin / POS / Distributor / Android POS / Design System)
  return (
    <div className="app-container">
      {/* Sidebar for Internal Applications */}
      <AppSidebar
        currentRole={currentRole}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        authUser={authUser}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="main-content-wrapper">
        {/* Global Header */}
        <AppHeader
          title={getPageTitle()}
          breadcrumbs={getBreadcrumbs()}
          currentRole={currentRole}
          authUser={authUser}
          onRoleChange={handleRoleChange}
          onLogout={handleLogout}
          onViewPublicWebsite={() => handleRoleChange('public')}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen(prev => !prev)}
          notifications={notifications}
          onNotificationClick={(notif) => {
            if (notif.action === 'GO_TO_INVENTORY') {
              handleTabChange('admin_inventory');
            } else if (notif.action === 'GO_TO_DISTRIBUTORS') {
              handleTabChange('admin_distributors');
            } else if (notif.action === 'GO_TO_SALES') {
              handleTabChange('pos_billing');
            }
          }}
        />

        {/* View Router */}
        <main className="page-body">
          {currentRole === 'design_system' && (
            <DesignSystemPreview
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />
          )}
          {currentRole === ROLES.DISTRIBUTOR && (
            <DistributorPortal
              authUser={authUser}
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />
          )}
          {currentRole === ROLES.OPERATOR && (
            <SalesOperatorTerminal
              authUser={authUser}
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />
          )}
          {currentRole === ROLES.VENDOR && (
            <VendorPortal
              authUser={authUser}
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />
          )}
          {currentRole === ROLES.ADMIN && (
            <AdminDashboard
              authUser={authUser}
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
}

export default App;



