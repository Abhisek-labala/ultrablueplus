import React, { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  Users,
  ShoppingCart,
  Warehouse,
  FileText,
  BarChart3,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Shield,
  PhoneCall,
  Sliders,
  Layers,
  FileCheck2,
  TrendingUp,
  Globe,
  BadgePercent,
  Sparkles,
  Tag,
  ShieldCheck,
  Building2,
  Database,
  MapPin,
  X,
  CreditCard,
  Settings
} from 'lucide-react';
import { Logo } from '../ui/Logo';
import { COMPANY_INFO } from '../../config/companyInfo';
import { ROLES } from '../../config/roles';

export const AppSidebar = ({
  currentRole = 'admin',
  activeTab = 'dashboard',
  onTabChange,
  isCollapsed = false,
  onToggleCollapse,
  authUser = null,
  isMobileOpen = false,
  onCloseMobile
}) => {
  // Track open/collapsed submenu groups (Closed by default as requested)
  const [expandedMenus, setExpandedMenus] = useState({});

  const toggleSubMenu = (menuId) => {
    setExpandedMenus(prev => ({ ...prev, [menuId]: !prev[menuId] }));
  };

  // Define navigation items grouped by role
  const getNavItems = () => {
    switch (currentRole) {
      case ROLES.OPERATOR:
        return [
          { id: 'pos_billing', label: 'Fast Sales POS', icon: ShoppingCart, badge: 'Active' },
          { id: 'stock_check', label: 'Live Stock Check', icon: Warehouse },
          { id: 'sales_history', label: 'Invoice Records', icon: FileText },
          { id: 'shift_summary', label: 'Shift Summary', icon: TrendingUp }
        ];

      case ROLES.VENDOR:
        return [
          { id: 'vendor_purchase', label: 'Purchase Entry', icon: Package, badge: 'Inward' },
          { id: 'vendor_sales', label: 'Sales Entry', icon: ShoppingCart, badge: 'POS' },
          { id: 'vendor_history', label: 'Entry History', icon: FileText }
        ];

      case ROLES.DISTRIBUTOR:
        return [
          { id: 'dist_dashboard', label: 'B2B Dashboard', icon: LayoutDashboard },
          { id: 'dist_catalog', label: 'Products', icon: Package },
          { id: 'dist_pricelist', label: 'Download Price List', icon: FileCheck2 },
          { id: 'dist_orders', label: 'Order & Enquiry History', icon: ShoppingCart },
          { id: 'dist_kyc', label: 'Distributor Profile / KYC', icon: Shield },
          { id: 'dist_ledger', label: 'Credit Ledger & Statement', icon: CreditCard }
        ];

      case 'design_system':
        return [
          { id: 'ds_preview', label: 'Design System Preview', icon: Sliders, badge: 'Sec 45' },
          { id: 'ds_colors', label: 'Color Tokens (60/30/10)', icon: Layers },
          { id: 'ds_components', label: 'Component Primitives', icon: Package },
          { id: 'ds_feedback', label: 'Feedback States', icon: MessageSquare }
        ];

      case 'admin':
      default:
        return [
          { id: 'admin_dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
          { id: 'admin_products', label: 'Products & Storefront', icon: Package, badge: 'Live' },
          { id: 'admin_prices', label: 'Pricing Engine', icon: BadgePercent, badge: 'Live GST' },
          { id: 'admin_offers', label: 'Offers & Promotions', icon: Sparkles, badge: 'Deals' },
          { id: 'admin_distributors', label: 'Distributor Accounts', icon: Users, badge: 'B2B' },
          { id: 'admin_operators', label: 'Sales Operators', icon: Shield, badge: 'Active' },
          { id: 'admin_vendors', label: 'Vendor Accounts', icon: Building2, badge: 'Approval' },
          { id: 'admin_vendor_entries', label: 'Vendor Sales & Purchases', icon: FileText },
          { id: 'admin_inventory', label: 'Inventory & Refills', icon: Warehouse, badge: 'Multi-Depot' },
          { id: 'admin_sales', label: 'Sales & POS Invoices', icon: ShoppingCart },
          { id: 'admin_inquiries', label: 'Customer Enquiries', icon: MessageSquare, badge: 'Leads' },
          { id: 'admin_reports', label: 'Reports & Analytics', icon: BarChart3 },
          { id: 'admin_settings', label: 'Company & GST Settings', icon: Settings }
        ];
    }
  };

  const navItems = getNavItems();

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`app-sidebar ${isMobileOpen ? 'mobile-open' : ''} ${isCollapsed ? 'collapsed' : 'expanded'}`}
        style={{
          width: isCollapsed ? 'var(--sidebar-width-collapsed)' : 'var(--sidebar-width-expanded)',
          backgroundColor: '#040D1E',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          position: 'sticky',
          top: 0,
          zIndex: 120,
          transition: 'width var(--transition-normal), transform 0.28s cubic-bezier(0.4, 0, 0.2, 1)',
          borderRight: '1px solid #13274F',
          userSelect: 'none'
        }}
      >
        {/* Sidebar Header with Brand Logo and Mobile Close Button */}
        <div
          style={{
            height: 'var(--header-height)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isCollapsed ? 'center' : 'space-between',
            padding: isCollapsed ? '0' : '0 var(--space-5)',
            borderBottom: '1px solid var(--brand-navy-border)',
            overflow: 'hidden'
          }}
        >
          {!isCollapsed ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <Logo size="small" variant="dark" />
              <button
                type="button"
                className="sidebar-mobile-close-btn"
                onClick={onCloseMobile}
                aria-label="Close Navigation"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94A3B8',
                  cursor: 'pointer',
                  padding: '6px',
                  borderRadius: '6px',
                  display: 'none'
                }}
              >
                <X size={20} />
              </button>
            </div>
          ) : (
            <div style={{ width: '32px', height: '32px', borderRadius: '6px', background: 'var(--brand-blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, color: '#FFFFFF' }}>
              UB+
            </div>
          )}
        </div>

        {/* Role Indicator Banner */}
        {!isCollapsed && (
          <div
            style={{
              padding: '10px 16px',
              backgroundColor: 'var(--brand-navy-dark)',
              borderBottom: '1px solid var(--brand-navy-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '11px'
            }}
          >
            <span style={{ color: 'var(--brand-cyan)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {currentRole.replace('_', ' ')}
            </span>
          </div>
        )}

        {/* Navigation Links */}
        <nav style={{ flex: 1, padding: 'var(--space-3) var(--space-2)', overflowY: 'auto' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
              const isParentActive = activeTab === item.id || (hasSubItems && item.subItems.some(sub => sub.id === activeTab));
              const isSubOpen = Boolean(expandedMenus[item.id]);

              return (
                <div key={item.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      if (hasSubItems) {
                        if (isCollapsed) {
                          onTabChange(item.subItems[0].id);
                          if (onCloseMobile) onCloseMobile();
                        } else {
                          toggleSubMenu(item.id);
                          if (!isParentActive) {
                            onTabChange(item.subItems[0].id);
                            if (onCloseMobile) onCloseMobile();
                          }
                        }
                      } else {
                        onTabChange(item.id);
                        if (onCloseMobile) onCloseMobile();
                      }
                    }}
                    title={isCollapsed ? item.label : undefined}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      width: '100%',
                      padding: isCollapsed ? '12px 0' : '10px 14px',
                      justifyContent: isCollapsed ? 'center' : 'flex-start',
                      backgroundColor: isParentActive ? 'rgba(0, 200, 245, 0.14)' : 'transparent',
                      color: isParentActive ? '#FFFFFF' : '#CBD5E1',
                      border: isParentActive ? '1px solid rgba(0, 200, 245, 0.3)' : '1px solid transparent',
                      borderRadius: 'var(--radius-sm)',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: isParentActive ? 700 : 500,
                      position: 'relative',
                      transition: 'all var(--transition-fast)',
                      textAlign: 'left'
                    }}
                    onMouseEnter={(e) => {
                      if (!isParentActive) {
                        e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                        e.currentTarget.style.color = '#FFFFFF';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isParentActive) {
                        e.currentTarget.style.backgroundColor = 'transparent';
                        e.currentTarget.style.color = '#CBD5E1';
                      }
                    }}
                  >
                    {/* Active Indicator Bar on the Left */}
                    {isParentActive && (
                      <div
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: '4px',
                          bottom: '4px',
                          width: '3px',
                          backgroundColor: 'var(--brand-cyan)',
                          borderRadius: '0 2px 2px 0',
                          boxShadow: '0 0 10px var(--brand-cyan)'
                        }}
                      />
                    )}

                    <Icon
                      size={18}
                      color={isParentActive ? 'var(--brand-cyan)' : '#94A3B8'}
                      style={{ flexShrink: 0 }}
                    />

                    {!isCollapsed && (
                      <>
                        <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.label}
                        </span>

                        {item.badge && (
                          <span
                            style={{
                              fontSize: '10px',
                              padding: '2px 7px',
                              borderRadius: '10px',
                              backgroundColor: item.badge === 'Live GST' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(0, 200, 245, 0.15)',
                              color: item.badge === 'Live GST' ? '#34D399' : 'var(--brand-cyan)',
                              fontWeight: 700,
                              border: item.badge === 'Live GST' ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(0, 200, 245, 0.3)'
                            }}
                          >
                            {item.badge}
                          </span>
                        )}

                        {hasSubItems && (
                          <ChevronDown
                            size={14}
                            color="#94A3B8"
                            style={{
                              transform: isSubOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                              transition: 'transform var(--transition-fast)'
                            }}
                          />
                        )}
                      </>
                    )}
                  </button>

                  {/* Submenu Accordion Items */}
                  {!isCollapsed && hasSubItems && isSubOpen && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        paddingLeft: '24px',
                        marginTop: '2px',
                        borderLeft: '2px solid rgba(0, 200, 245, 0.2)',
                        marginLeft: '18px'
                      }}
                    >
                      {item.subItems.map((sub) => {
                        const SubIcon = sub.icon;
                        const isSubActive = activeTab === sub.id || (sub.id === 'admin_products_master' && activeTab === 'admin_products');

                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              onTabChange(sub.id);
                              if (onCloseMobile) onCloseMobile();
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              width: '100%',
                              padding: '7px 10px',
                              backgroundColor: isSubActive ? 'rgba(0, 200, 245, 0.22)' : 'transparent',
                              color: isSubActive ? 'var(--brand-cyan)' : '#94A3B8',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '12px',
                              fontWeight: isSubActive ? 700 : 500,
                              textAlign: 'left',
                              transition: 'all var(--transition-fast)'
                            }}
                            onMouseEnter={(e) => {
                              if (!isSubActive) {
                                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.06)';
                                e.currentTarget.style.color = '#FFFFFF';
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (!isSubActive) {
                                e.currentTarget.style.backgroundColor = 'transparent';
                                e.currentTarget.style.color = '#94A3B8';
                              }
                            }}
                          >
                            <SubIcon size={14} color={isSubActive ? 'var(--brand-cyan)' : '#64748B'} />
                            <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {sub.label}
                            </span>
                            {sub.badge && (
                              <span style={{ fontSize: '9px', padding: '1px 5px', borderRadius: '4px', backgroundColor: 'rgba(255, 255, 255, 0.1)', color: '#94A3B8', fontWeight: 600 }}>
                                {sub.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Sidebar Collapse Toggle Button */}
        <div
          style={{
            padding: '10px',
            borderTop: '1px solid var(--brand-navy-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isCollapsed ? 'center' : 'flex-end'
          }}
        >
          <button
            onClick={onToggleCollapse}
            className="ub-btn ub-btn-ghost ub-btn-icon sidebar-collapse-btn"
            style={{ color: 'var(--text-on-dark-secondary)', padding: '6px' }}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>
      </aside>
    </>
  );
};
