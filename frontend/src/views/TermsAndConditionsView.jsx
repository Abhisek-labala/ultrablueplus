import React, { useState } from 'react';
import { ArrowLeft, FileText, ShieldCheck, Scale, Mail, Phone, MapPin, Sun, Moon } from 'lucide-react';
import { Logo } from '../components/ui/Logo';
import { COMPANY_INFO } from '../config/companyInfo';

export function TermsAndConditionsView({ onBack }) {
  const effectiveDate = 'December 13, 2026';
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('ub_theme');
    return saved ? saved === 'dark' : false;
  });

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      localStorage.setItem('ub_theme', next ? 'dark' : 'light');
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
      return next;
    });
  };

  const colors = isDark
    ? {
        bg: '#040D1E',
        card: '#0F223D',
        surface: '#0B192F',
        border: '#1E3A5F',
        text: '#F8FAFC',
        muted: '#94A3B8',
        body: '#CBD5E1',
        accent: '#00C8F5',
        pillBg: 'rgba(0, 200, 245, 0.1)',
      }
    : {
        bg: '#F8FAFC',
        card: '#FFFFFF',
        surface: '#F8FAFC',
        border: '#E2E8F0',
        text: '#0F172A',
        muted: '#475569',
        body: '#334155',
        accent: '#0056D2',
        pillBg: '#F1F5F9',
      };

  const sections = [
    {
      title: '1. Acceptance of Terms',
      items: [
        `By accessing or using the ${COMPANY_INFO.brandName} web portal or mobile application operated by ${COMPANY_INFO.name}, you agree to be bound by these Terms and Conditions and our Privacy Policy.`,
        'If you are using the platform on behalf of a business, fleet, distributor, or vendor entity, you represent that you are authorized to bind that entity to these terms.',
      ],
    },
    {
      title: '2. Authorized Accounts, Roles & KYC Verification',
      items: [
        'Platform access is strictly divided into authorized roles: Admin, Distributor, Vendor, and Sales Operator.',
        'Self-registered Distributor, Vendor, and Sales Operator accounts remain in Pending status until verified and approved by an authorized Admin.',
        'Distributors must provide accurate business, contact, and 15-character GSTIN details. Accounts may be suspended or deactivated if fraudulent or inaccurate KYC information is detected.',
        'Users are responsible for safeguarding their login credentials and terminal PINs and must immediately report any unauthorized access.',
      ],
    },
    {
      title: '3. Product Quality Standards & Usage',
      items: [
        `${COMPANY_INFO.brandName} Diesel Exhaust Fluid (AUS 32) is manufactured in accordance with ISO 22241-1 and BIS ${COMPANY_INFO.isStandard} (License: ${COMPANY_INFO.bisLicense}) for BS-VI and Euro-VI SCR systems.`,
        'Products must be stored, handled, and dispensed in clean, uncontaminated containers away from direct sunlight and extreme temperatures to preserve purity.',
        `${COMPANY_INFO.name} is not liable for SCR system damage resulting from improper storage, dilution, or contamination after delivery.`,
      ],
    },
    {
      title: '4. Pricing, GST Taxation & Credit Terms',
      items: [
        'All wholesale distributor rates, MRP, and promotional discounts are governed by the live Pricing Engine and applicable GST rates (18% standard for AUS 32 unless otherwise specified).',
        'Quotations issued against commercial enquiries are valid only until the stated Valid Until date.',
        'Approved B2B Distributors may be granted a credit limit at Admin discretion. Credit purchases (Full Credit or Part Credit) are recorded in the Distributor Credit Ledger and must be settled within agreed payment cycles.',
        `${COMPANY_INFO.name} reserves the right to pause B2B order approvals or credit billing if an account exceeds its approved credit limit or has overdue settlements.`,
      ],
    },
    {
      title: '5. Orders, Dispatch & POS Billing',
      items: [
        'B2B requisitions submitted by Distributors are subject to Admin review and depot stock availability before operator dispatch and billing.',
        'Sales Operator POS billing enforces anti-overbill stock checks; invoices cannot be generated for quantities exceeding available depot batch stock.',
        'All tax invoices generated through the platform are official GST accounting records.',
      ],
    },
    {
      title: '6. Limitation of Liability',
      items: [
        `To the maximum extent permitted by applicable law, ${COMPANY_INFO.name} shall not be liable for any indirect, incidental, or consequential damages arising from platform downtime, network interruptions, or third-party carrier delays.`,
      ],
    },
    {
      title: '7. Governing Law & Jurisdiction',
      items: [
        'These Terms and Conditions are governed by the laws of India. Any disputes arising out of or in connection with the use of the platform or supply of goods shall be subject to the exclusive jurisdiction of the courts in Bhadrak, Odisha.',
      ],
    },
    {
      title: '8. Changes to Terms',
      items: [
        'We may update these Terms and Conditions from time to time. Continued use of the platform after updates are posted constitutes acceptance of the revised terms.',
      ],
    },
  ];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.bg, color: colors.text }}>
      {/* Top Bar */}
      <header
        style={{
          backgroundColor: '#0A1A2F',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          padding: '14px 24px',
          position: 'sticky',
          top: 0,
          zIndex: 20,
        }}
      >
        <div
          style={{
            maxWidth: '960px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <Logo size="sm" variant="dark" />
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.2)',
                backgroundColor: 'rgba(255,255,255,0.08)',
                color: isDark ? '#FBBF24' : '#7DD3FC',
                cursor: 'pointer',
              }}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              onClick={onBack}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.2)',
                backgroundColor: 'rgba(255,255,255,0.08)',
                color: '#FFFFFF',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={16} />
              Back to Website
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ maxWidth: '960px', margin: '0 auto', padding: '32px 20px 64px' }}>
        <div
          style={{
            backgroundColor: colors.card,
            borderRadius: '16px',
            border: `1px solid ${colors.border}`,
            padding: '28px',
            boxShadow: isDark ? '0 8px 30px rgba(0, 0, 0, 0.35)' : '0 4px 20px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: colors.accent, fontWeight: 700, fontSize: '13px', marginBottom: '8px' }}>
            <Scale size={18} />
            <span>TERMS OF SERVICE &amp; COMMERCIAL SUPPLY</span>
          </div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, color: colors.text, margin: '0 0 8px 0' }}>
            Terms &amp; Conditions — {COMPANY_INFO.brandName}
          </h1>
          <p style={{ fontSize: '14px', color: colors.muted, margin: '0 0 20px 0', lineHeight: 1.6 }}>
            Effective Date: <strong>{effectiveDate}</strong> &bull; Operated by{' '}
            <strong>{COMPANY_INFO.name}</strong> ({COMPANY_INFO.brandName}). Please read these terms carefully before using the {COMPANY_INFO.brandName} web portal, mobile application, or placing commercial orders.
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '12px 16px',
              backgroundColor: colors.pillBg,
              borderRadius: '10px',
              marginBottom: '24px',
              fontSize: '13px',
              color: colors.body,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={15} color={colors.accent} /> ISO 22241-1 &amp; BIS Certified Supply
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <FileText size={15} color={colors.accent} /> GST Compliant B2B &amp; POS Billing
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {sections.map((section) => (
              <section key={section.title}>
                <h2 style={{ fontSize: '17px', fontWeight: 700, color: colors.text, margin: '0 0 8px 0' }}>
                  {section.title}
                </h2>
                <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px', color: colors.body, fontSize: '14px', lineHeight: 1.6 }}>
                  {section.items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}

            {/* Contact Block */}
            <section
              style={{
                marginTop: '8px',
                padding: '18px',
                borderRadius: '12px',
                backgroundColor: colors.surface,
                border: `1px solid ${colors.border}`,
              }}
            >
              <h2 style={{ fontSize: '17px', fontWeight: 700, color: colors.text, margin: '0 0 10px 0' }}>
                9. Contact Us
              </h2>
              <p style={{ fontSize: '14px', color: colors.muted, margin: '0 0 10px 0' }}>
                For questions regarding these Terms &amp; Conditions, commercial supply, or account compliance, contact:
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', color: colors.text }}>
                <div><strong>{COMPANY_INFO.name}</strong> (GSTIN: {COMPANY_INFO.gstin})</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: colors.body }}>
                  <MapPin size={15} color={colors.accent} /> {COMPANY_INFO.plantAddress}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: colors.body }}>
                  <Mail size={15} color={colors.accent} /> <a href={`mailto:${COMPANY_INFO.email}`} style={{ color: colors.accent, textDecoration: 'none' }}>{COMPANY_INFO.email}</a>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: colors.body }}>
                  <Phone size={15} color={colors.accent} /> {COMPANY_INFO.salesHotline}
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

export default TermsAndConditionsView;
