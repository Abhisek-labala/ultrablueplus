import React, { useState, useEffect } from 'react';
import {
  Settings,
  Building2,
  FileText,
  Phone,
  ShieldCheck,
  Save,
  RotateCcw,
  Image as ImageIcon,
  Upload,
  Trash2
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { COMPANY_INFO, updateCompanyInfoCache } from '../../config/companyInfo';
import { SettingsAPI, ProductAPI } from '../../services/api';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export const AdminSettingsView = ({ onShowToast }) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [errors, setErrors] = useState({});

  const buildFormState = (src) => ({
    name: src.name || '',
    brand: src.brand || '',
    brandName: src.brandName || '',
    tagline: src.tagline || '',
    manufacturer: src.manufacturer || '',
    proprietor: src.proprietor || '',
    plantAddress: src.plantAddress || '',
    salesHotline: src.salesHotline || '',
    supportPhone: src.supportPhone || '',
    email: src.email || '',
    gstin: src.gstin || '',
    state: src.state || '',
    stateCode: src.stateCode || '',
    defaultHsn: src.defaultHsn || '',
    defaultGstRate: String(src.defaultGstRate ?? 18),
    invoicePrefix: src.invoicePrefix || 'INVOICE-',
    invoiceNextNumber: String(src.invoiceNextNumber ?? 1),
    nextInvoicePreview: src.nextInvoicePreview || '',
    isStandard: src.isStandard || '',
    bisLicense: src.bisLicense || '',
    invoiceFooterImage: src.invoiceFooterImage || '',
    invoiceFooterWidth: Math.min(100, Math.max(20, Number(src.invoiceFooterWidth ?? 100) || 100)),
    invoiceFooterHeight: Math.min(240, Math.max(40, Number(src.invoiceFooterHeight ?? 120) || 120)),
    invoiceFooterAlign: ['left', 'center', 'right'].includes(String(src.invoiceFooterAlign || 'center').toLowerCase())
      ? String(src.invoiceFooterAlign || 'center').toLowerCase()
      : 'center',
    termsText: Array.isArray(src.terms) ? src.terms.join('\n') : ''
  });

  const [form, setForm] = useState(() => buildFormState(COMPANY_INFO));

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const data = await SettingsAPI.getCompany();
      if (data) {
        updateCompanyInfoCache(data);
        setForm(buildFormState(COMPANY_INFO));
      }
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load company settings.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      nextErrors.name = 'Company Legal Name is required (at least 2 characters).';
    }
    const cleanGstin = form.gstin.trim().toUpperCase();
    if (!cleanGstin || !GSTIN_REGEX.test(cleanGstin)) {
      nextErrors.gstin = 'Enter a valid 15-character GSTIN (e.g. 21AABCU9603R1ZM).';
    }
    if (!form.email.trim() || !EMAIL_REGEX.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid company email address.';
    }
    const rate = Number(form.defaultGstRate);
    if (Number.isNaN(rate) || rate < 0 || rate > 100) {
      nextErrors.defaultGstRate = 'Default GST rate must be between 0 and 100.';
    }
    const nextIdx = Number(form.invoiceNextNumber);
    if (!form.invoiceNextNumber || Number.isNaN(nextIdx) || !Number.isInteger(nextIdx) || nextIdx < 1) {
      nextErrors.invoiceNextNumber = 'Starting index must be a whole number (minimum 1).';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validate()) {
      if (onShowToast) onShowToast('Please fix the highlighted validation errors.', 'error');
      return;
    }

    setSaving(true);
    try {
      const termsArray = form.termsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const payload = {
        name: form.name.trim(),
        brand: form.brand.trim(),
        brandName: form.brandName.trim(),
        tagline: form.tagline.trim(),
        manufacturer: form.manufacturer.trim(),
        proprietor: form.proprietor.trim(),
        plantAddress: form.plantAddress.trim(),
        phone: form.supportPhone.trim() || form.salesHotline.trim(),
        salesHotline: form.salesHotline.trim(),
        supportPhone: form.supportPhone.trim(),
        email: form.email.trim().toLowerCase(),
        gstin: form.gstin.trim().toUpperCase(),
        state: form.state.trim(),
        stateCode: form.stateCode.trim(),
        defaultHsn: form.defaultHsn.trim(),
        defaultGstRate: Number(form.defaultGstRate),
        invoicePrefix: form.invoicePrefix.trim() || 'INVOICE-',
        invoiceNextNumber: Math.max(1, parseInt(form.invoiceNextNumber, 10) || 1),
        isStandard: form.isStandard.trim(),
        bisLicense: form.bisLicense.trim(),
        invoiceFooterImage: form.invoiceFooterImage.trim(),
        invoiceFooterWidth: Math.min(100, Math.max(20, Number(form.invoiceFooterWidth) || 100)),
        invoiceFooterHeight: Math.min(240, Math.max(40, Number(form.invoiceFooterHeight) || 120)),
        invoiceFooterAlign: ['left', 'center', 'right'].includes(form.invoiceFooterAlign) ? form.invoiceFooterAlign : 'center',
        terms: termsArray
      };

      const res = await SettingsAPI.updateCompany(payload);
      if (res?.data) {
        updateCompanyInfoCache(res.data);
        setForm(buildFormState(COMPANY_INFO));
      }
      if (onShowToast) onShowToast('Company, GST & invoice settings saved! Changes apply to web & mobile invoices.', 'success');
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to save company settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const validateBannerDimensions = (file) => new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const { naturalWidth: w, naturalHeight: h } = img;
      URL.revokeObjectURL(objectUrl);
      const ratio = w / (h || 1);
      if (w < 800 || w > 2400 || h < 140 || h > 400 || ratio < 3.5 || ratio > 6.5) {
        reject(
          new Error(
            `Invalid banner size (${w}×${h} px). Accepted wide banner size: 1200×220 px (min 800×140 px, max 2400×400 px, wide ratio 3.5:1–6.5:1).`
          )
        );
        return;
      }
      resolve({ w, h });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image dimensions. Please upload a valid PNG, JPG, or WebP banner.'));
    };
    img.src = objectUrl;
  });

  const handleBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    try {
      await validateBannerDimensions(file);
      const res = await ProductAPI.uploadImage(file);
      const uploadedUrl = res?.url || res?.path || '';
      if (uploadedUrl) {
        setForm((prev) => ({ ...prev, invoiceFooterImage: uploadedUrl }));
        if (onShowToast) onShowToast('Footer banner uploaded! Click "Save Company & GST Settings" to apply to all invoices.', 'success');
      }
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to upload footer banner.', 'error');
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const cardStyle = {
    backgroundColor: 'var(--bg-card)',
    padding: '20px',
    borderRadius: '12px',
    border: '1px solid var(--border-medium)',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px'
  };

  const labelStyle = {
    display: 'block',
    fontSize: '12px',
    fontWeight: 600,
    marginBottom: '6px',
    color: 'var(--text-secondary)'
  };

  return (
    <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-card)', padding: '16px 20px', borderRadius: '12px', border: '1px solid var(--border-medium)', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings size={20} color="var(--brand-cyan)" />
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>Company, GST & Invoice Settings</h3>
          </div>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
            Configure statutory GSTIN, company details, and invoice defaults used across Web, Mobile POS, PDF slips, and WhatsApp receipts.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Button type="button" size="sm" variant="secondary" icon={RotateCcw} onClick={fetchSettings} disabled={loading || saving}>
            Reload
          </Button>
          <Button type="submit" size="sm" variant="gold" icon={Save} disabled={saving || loading}>
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </div>

      {/* Section 1: Statutory GST & Tax Defaults */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
          <FileText size={18} color="var(--brand-blue)" />
          <strong style={{ fontSize: '14px' }}>Statutory GST & Tax Defaults</strong>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
          <div>
            <label style={labelStyle}>GSTIN (15-Character Tax ID) *</label>
            <Input
              value={form.gstin}
              onChange={(e) => {
                setForm({ ...form, gstin: e.target.value.toUpperCase() });
                if (errors.gstin) setErrors((prev) => ({ ...prev, gstin: null }));
              }}
              placeholder="e.g. 21AABCU9603R1ZM"
              maxLength={15}
              error={errors.gstin}
            />
          </div>
          <div>
            <label style={labelStyle}>Default HSN Code</label>
            <Input
              value={form.defaultHsn}
              onChange={(e) => setForm({ ...form, defaultHsn: e.target.value })}
              placeholder="e.g. 31021000"
            />
          </div>
          <div>
            <label style={labelStyle}>Default GST Rate (%)</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={form.defaultGstRate}
              onChange={(e) => {
                setForm({ ...form, defaultGstRate: e.target.value });
                if (errors.defaultGstRate) setErrors((prev) => ({ ...prev, defaultGstRate: null }));
              }}
              error={errors.defaultGstRate}
            />
          </div>
          <div>
            <label style={labelStyle}>Invoice Number Prefix</label>
            <Input
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
              placeholder="e.g. INVOICE- or AG 2026-27"
            />
          </div>
          <div>
            <label style={labelStyle}>Invoice Starting / Min Index</label>
            <Input
              type="number"
              min="1"
              step="1"
              value={form.invoiceNextNumber}
              onChange={(e) => {
                setForm({ ...form, invoiceNextNumber: e.target.value });
                if (errors.invoiceNextNumber) setErrors((prev) => ({ ...prev, invoiceNextNumber: null }));
              }}
              placeholder="e.g. 1"
              error={errors.invoiceNextNumber}
            />
            <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {form.nextInvoicePreview
                ? `Next auto-generated invoice: ${form.nextInvoicePreview}`
                : 'Auto-skips any already used numbers to prevent duplicates.'}
            </span>
          </div>
          <div>
            <label style={labelStyle}>Registered State</label>
            <Input
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              placeholder="e.g. Odisha"
            />
          </div>
          <div>
            <label style={labelStyle}>GST State Code</label>
            <Input
              value={form.stateCode}
              onChange={(e) => setForm({ ...form, stateCode: e.target.value })}
              placeholder="e.g. 21"
            />
          </div>
        </div>
      </div>

      {/* Section 2: Company & Brand Identity */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
          <Building2 size={18} color="var(--brand-cyan)" />
          <strong style={{ fontSize: '14px' }}>Company & Brand Identity</strong>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
          <div>
            <label style={labelStyle}>Company Legal Name *</label>
            <Input
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                if (errors.name) setErrors((prev) => ({ ...prev, name: null }));
              }}
              placeholder="e.g. AYUSH GREEN ENERGY"
              error={errors.name}
            />
          </div>
          <div>
            <label style={labelStyle}>Invoice Brand Subtitle</label>
            <Input
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="e.g. UltraBlue+ Diesel Exhaust Fluid (DEF)"
            />
          </div>
          <div>
            <label style={labelStyle}>Short Brand Name</label>
            <Input
              value={form.brandName}
              onChange={(e) => setForm({ ...form, brandName: e.target.value })}
              placeholder="e.g. UltraBlue+"
            />
          </div>
          <div>
            <label style={labelStyle}>Manufacturer Name</label>
            <Input
              value={form.manufacturer}
              onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
              placeholder="e.g. Ayush Green Energy"
            />
          </div>
          <div>
            <label style={labelStyle}>Proprietor / Authorized Person</label>
            <Input
              value={form.proprietor}
              onChange={(e) => setForm({ ...form, proprietor: e.target.value })}
              placeholder="e.g. Mr. Anil Kumar Nayak"
            />
          </div>
        </div>

        <div>
          <label style={labelStyle}>Brand Tagline</label>
          <Input
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            placeholder="High-Purity Genuine DEF & Industrial Lubricants for Fleets"
          />
        </div>
      </div>

      {/* Section 3: Plant Address & Contact Details */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
          <Phone size={18} color="var(--status-success)" />
          <strong style={{ fontSize: '14px' }}>Plant Address & Contact Details</strong>
        </div>

        <div>
          <label style={labelStyle}>Registered Plant / Office Address</label>
          <Input
            value={form.plantAddress}
            onChange={(e) => setForm({ ...form, plantAddress: e.target.value })}
            placeholder="At- Guagan, Dist- Bhadrak, Odisha, Pin- 756101, India"
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
          <div>
            <label style={labelStyle}>Company Email *</label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => {
                setForm({ ...form, email: e.target.value });
                if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
              }}
              placeholder="ayush.greenenergy1@gmail.com"
              error={errors.email}
            />
          </div>
          <div>
            <label style={labelStyle}>Sales Hotline</label>
            <Input
              value={form.salesHotline}
              onChange={(e) => setForm({ ...form, salesHotline: e.target.value })}
              placeholder="+91 9853675971"
            />
          </div>
          <div>
            <label style={labelStyle}>Support / Helpline Phone</label>
            <Input
              value={form.supportPhone}
              onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
              placeholder="+91 9853675971"
            />
          </div>
        </div>
      </div>

      {/* Section 4: Compliance & Invoice Terms */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
          <ShieldCheck size={18} color="var(--brand-gold)" />
          <strong style={{ fontSize: '14px' }}>Quality Standards & Invoice Terms</strong>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
          <div>
            <label style={labelStyle}>IS Standard</label>
            <Input
              value={form.isStandard}
              onChange={(e) => setForm({ ...form, isStandard: e.target.value })}
              placeholder="IS 17042 (PART 1): 2020"
            />
          </div>
          <div>
            <label style={labelStyle}>BIS License Number</label>
            <Input
              value={form.bisLicense}
              onChange={(e) => setForm({ ...form, bisLicense: e.target.value })}
              placeholder="CM/L-5200161078"
            />
          </div>
        </div>

        <div>
          <label style={labelStyle}>Invoice Terms & Conditions (one per line)</label>
          <textarea
            rows={4}
            value={form.termsText}
            onChange={(e) => setForm({ ...form, termsText: e.target.value })}
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: '8px',
              border: '1px solid var(--border-medium)',
              backgroundColor: 'var(--bg-app)',
              color: 'var(--text-primary)',
              fontSize: '13px',
              fontFamily: 'inherit',
              resize: 'vertical'
            }}
            placeholder="Enter invoice terms, one per line..."
          />
        </div>
      </div>

      {/* Section 5: Invoice Footer Advertisement Banner */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
          <ImageIcon size={18} color="var(--brand-cyan)" />
          <strong style={{ fontSize: '14px' }}>Invoice Footer Advertisement Banner (Web & Mobile)</strong>
        </div>

        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>
          Upload a wide promotional or advertisement banner image. Accepted size: <strong>1200×220 px</strong> (min 800×140 px, max 2400×400 px, wide banner ratio 3.5:1–6.5:1). It fits full-width at the bottom of Web Invoices, Print/PDF slips, and Mobile POS receipts.
        </p>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '8px',
              backgroundColor: 'var(--bg-app)',
              border: '1px solid var(--border-medium)',
              color: 'var(--text-primary)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: uploadingBanner ? 'wait' : 'pointer'
            }}
          >
            <Upload size={14} />
            {uploadingBanner ? 'Uploading Banner...' : 'Upload Banner Image'}
            <input
              type="file"
              accept="image/*"
              onChange={handleBannerUpload}
              disabled={uploadingBanner}
              style={{ display: 'none' }}
            />
          </label>

          {form.invoiceFooterImage && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              icon={Trash2}
              style={{ color: 'var(--status-danger)' }}
              onClick={() => setForm({ ...form, invoiceFooterImage: '' })}
            >
              Remove Banner
            </Button>
          )}
        </div>

        {form.invoiceFooterImage && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Banner Width, Max Height & Alignment Controls */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', padding: '12px', borderRadius: '8px', backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-subtle)' }}>
              {/* Width % */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ ...labelStyle, margin: 0 }}>Banner Width in Row</label>
                  <strong style={{ fontSize: '12px', color: 'var(--brand-cyan)' }}>{form.invoiceFooterWidth}%</strong>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={form.invoiceFooterWidth}
                  onChange={(e) => setForm({ ...form, invoiceFooterWidth: Number(e.target.value) })}
                  style={{ width: '100%', cursor: 'pointer' }}
                />
                <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                  {[25, 50, 75, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setForm({ ...form, invoiceFooterWidth: preset })}
                      style={{
                        padding: '3px 9px',
                        fontSize: '11px',
                        fontWeight: 700,
                        borderRadius: '6px',
                        border: `1px solid ${form.invoiceFooterWidth === preset ? 'var(--brand-cyan)' : 'var(--border-medium)'}`,
                        backgroundColor: form.invoiceFooterWidth === preset ? 'rgba(6, 182, 212, 0.14)' : 'var(--bg-surface)',
                        color: form.invoiceFooterWidth === preset ? 'var(--brand-cyan)' : 'var(--text-secondary)',
                        cursor: 'pointer'
                      }}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Max Height px */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ ...labelStyle, margin: 0 }}>Max Height</label>
                  <strong style={{ fontSize: '12px', color: 'var(--brand-cyan)' }}>{form.invoiceFooterHeight}px</strong>
                </div>
                <input
                  type="range"
                  min={40}
                  max={240}
                  step={10}
                  value={form.invoiceFooterHeight}
                  onChange={(e) => setForm({ ...form, invoiceFooterHeight: Number(e.target.value) })}
                  style={{ width: '100%', cursor: 'pointer' }}
                />
                <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                  {[60, 100, 120, 160, 200].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setForm({ ...form, invoiceFooterHeight: preset })}
                      style={{
                        padding: '3px 8px',
                        fontSize: '11px',
                        fontWeight: 700,
                        borderRadius: '6px',
                        border: `1px solid ${form.invoiceFooterHeight === preset ? 'var(--brand-cyan)' : 'var(--border-medium)'}`,
                        backgroundColor: form.invoiceFooterHeight === preset ? 'rgba(6, 182, 212, 0.14)' : 'var(--bg-surface)',
                        color: form.invoiceFooterHeight === preset ? 'var(--brand-cyan)' : 'var(--text-secondary)',
                        cursor: 'pointer'
                      }}
                    >
                      {preset}px
                    </button>
                  ))}
                </div>
              </div>

              {/* Alignment */}
              <div>
                <label style={labelStyle}>Alignment in Row</label>
                <div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
                  {[
                    { value: 'left', label: 'Left' },
                    { value: 'center', label: 'Center' },
                    { value: 'right', label: 'Right' }
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm({ ...form, invoiceFooterAlign: opt.value })}
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        fontSize: '12px',
                        fontWeight: 700,
                        borderRadius: '6px',
                        border: `1px solid ${form.invoiceFooterAlign === opt.value ? 'var(--brand-cyan)' : 'var(--border-medium)'}`,
                        backgroundColor: form.invoiceFooterAlign === opt.value ? 'rgba(6, 182, 212, 0.14)' : 'var(--bg-surface)',
                        color: form.invoiceFooterAlign === opt.value ? 'var(--brand-cyan)' : 'var(--text-secondary)',
                        cursor: 'pointer'
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px' }}>
                  Applies to Web Invoices, Print/PDF, and Mobile POS receipts.
                </span>
              </div>
            </div>

            {/* Live Preview */}
            <div style={{ padding: '12px', borderRadius: '8px', border: '1px dashed var(--border-medium)', backgroundColor: '#FFFFFF', textAlign: form.invoiceFooterAlign }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#64748B', marginBottom: '8px', textAlign: 'center' }}>
                Live Invoice Footer Preview • Width: {form.invoiceFooterWidth}% • Max Height: {form.invoiceFooterHeight}px • Align: {form.invoiceFooterAlign.toUpperCase()}
              </div>
              <img
                src={form.invoiceFooterImage}
                alt="Invoice Footer Banner Preview"
                style={{
                  width: `${form.invoiceFooterWidth}%`,
                  maxWidth: '100%',
                  height: 'auto',
                  maxHeight: `${form.invoiceFooterHeight}px`,
                  objectFit: 'contain',
                  borderRadius: '6px',
                  display: 'block',
                  margin: form.invoiceFooterAlign === 'left'
                    ? '0 auto 0 0'
                    : (form.invoiceFooterAlign === 'right' ? '0 0 0 auto' : '0 auto')
                }}
              />
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
        <Button type="button" variant="secondary" icon={RotateCcw} onClick={fetchSettings} disabled={loading || saving}>
          Reset Changes
        </Button>
        <Button type="submit" variant="gold" icon={Save} disabled={saving || loading}>
          {saving ? 'Saving...' : 'Save Company & GST Settings'}
        </Button>
      </div>
    </form>
  );
};
