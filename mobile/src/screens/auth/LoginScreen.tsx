import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { AuthAPI, DistributorAPI, OperatorAPI } from '../../api';
import { Colors } from '../../theme/colors';
import { Logo } from '../../components/Logo';
import { PrivacyPolicyModal } from '../../components/PrivacyPolicyModal';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface DepotLocation {
  id: string | number;
  name: string;
  city?: string;
  state?: string;
  location_type?: string;
}

interface LoginScreenProps {
  onBack?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onBack }) => {
  const { login, serverUrl, setServerUrl, isLoading } = useAuth();
  const { isDark, colors, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();

  const bgPage = isDark ? '#0A1A2F' : colors.background;
  const bgCard = isDark ? '#0F2744' : colors.card;
  const textHeading = isDark ? '#FFFFFF' : colors.text;
  const textLabel = isDark ? '#CBD5E1' : '#334155';
  const textMuted = isDark ? '#94A3B8' : colors.textSecondary;
  const inputBg = isDark ? 'rgba(255, 255, 255, 0.05)' : '#F8FAFC';
  const inputBorder = isDark ? 'rgba(255, 255, 255, 0.15)' : colors.borderDark;
  const pillBg = isDark ? 'rgba(255, 255, 255, 0.08)' : '#E2E8F0';
  const pillBorder = isDark ? 'rgba(255, 255, 255, 0.12)' : '#CBD5E1';
  const cardBorder = isDark ? 'rgba(255, 255, 255, 0.12)' : colors.border;
  const bannerBg = isDark ? 'rgba(0, 102, 255, 0.12)' : '#EFF6FF';
  const bannerTitleColor = isDark ? '#60A5FA' : '#0369A1';
  const linkColor = isDark ? '#00C8F5' : '#0066FF';

  const [selectedRole, setSelectedRole] = useState<'operator' | 'distributor' | 'vendor'>('operator');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Login Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration Form State (mirrors web LoginPage.jsx)
  const [regForm, setRegForm] = useState({
    fullName: '',
    companyName: '',
    gstin: '',
    phone: '',
    email: '',
    location: '',
    password: '',
    confirmPassword: '',
    address: '',
    businessType: '',
    registrationDate: '',
    panNo: '',
    pincode: '',
    gstStatus: '',
  });
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // GST Real-Time Search State for Distributor Registration
  const [isGstSearching, setIsGstSearching] = useState(false);
  const [gstSearchResult, setGstSearchResult] = useState<any>(null);
  const [gstSearchError, setGstSearchError] = useState('');

  // Admin-configured Depots for Operator Registration
  const [depots, setDepots] = useState<DepotLocation[]>([]);
  const [depotsLoading, setDepotsLoading] = useState(false);
  const [depotsError, setDepotsError] = useState<string | null>(null);
  const [showDepotPicker, setShowDepotPicker] = useState(false);

  const [showConfig, setShowConfig] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [tempUrl, setTempUrl] = useState(serverUrl);

  const loadDepots = useCallback(async () => {
    setDepotsLoading(true);
    setDepotsError(null);
    try {
      const list = await OperatorAPI.getLocations();
      setDepots(Array.isArray(list) ? list : []);
    } catch (err: any) {
      setDepots([]);
      setDepotsError(err?.response?.data?.message || err?.message || 'Failed to load depots from server.');
    } finally {
      setDepotsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authMode === 'register' && selectedRole === 'operator') {
      loadDepots();
    }
  }, [authMode, selectedRole, serverUrl, loadDepots]);

  const roleMeta = {
    operator: {
      title: 'Sales & Plant POS Operator',
      subtitle: 'Real-time retail billing, thermal GST receipts, dispensing nozzle counter',
      icon: 'speedometer-outline' as const,
      demoEmail: 'operator@ultrablue.in',
    },
    distributor: {
      title: 'Wholesale B2B Distributor',
      subtitle: 'Wholesale requisitions, live B2B price lists, credit facility ledger',
      icon: 'briefcase-outline' as const,
      demoEmail: 'distributor@ultrablue.in',
    },
    vendor: {
      title: 'Authorized Vendor',
      subtitle: 'Record item purchase entries and direct customer sales entries',
      icon: 'storefront-outline' as const,
      demoEmail: 'vendor@ultrablue.in',
    },
  };

  const handleGstLookup = async (gstinToQuery?: string) => {
    const rawGstin = String(gstinToQuery ?? regForm.gstin ?? '').trim().toUpperCase();
    if (!rawGstin || rawGstin.length !== 15) {
      const msg = 'GSTIN must be 15 characters (e.g. 21AABCU9603R1ZM).';
      setGstSearchError(msg);
      return;
    }
    setGstSearchError('');
    setIsGstSearching(true);
    try {
      const res = await DistributorAPI.verifyGst(rawGstin);
      if (res && res.success) {
        if (res.is_registered_distributor) {
          setGstSearchResult(res);
          setGstSearchError(`A distributor with GSTIN '${rawGstin}' is already registered.`);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          return;
        }
        setGstSearchResult(res);
        setGstSearchError('');
        const autoCompanyName = res.data?.trade_name || res.data?.legal_name || res.data?.company_name || '';
        const autoLegalName = res.data?.legal_name || '';
        const rawCity = res.data?.district || res.data?.city || '';
        const rawState = res.data?.state || '';

        setRegForm((prev) => ({
          ...prev,
          gstin: rawGstin,
          fullName: autoLegalName || prev.fullName,
          companyName: autoCompanyName || prev.companyName,
          location: rawCity ? `${rawCity}, ${rawState}` : (rawState || prev.location),
          address: res.data?.address || '',
          businessType: res.data?.business_type || res.data?.constitution || '',
          registrationDate: res.data?.registration_date || '',
          panNo: res.data?.pan || '',
          pincode: res.data?.pincode || '',
          gstStatus: res.data?.status || 'Active',
        }));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setGstSearchResult(null);
        setGstSearchError(res?.message || 'GST verification failed.');
      }
    } catch (err: any) {
      setGstSearchResult(null);
      const msg = err.response?.data?.message || err.message || 'GST verification failed.';
      setGstSearchError(msg);
    } finally {
      setIsGstSearching(false);
    }
  };

  const resetRegForm = () => {
    setRegForm({
      fullName: '',
      companyName: '',
      gstin: '',
      phone: '',
      email: '',
      location: '',
      password: '',
      confirmPassword: '',
      address: '',
      businessType: '',
      registrationDate: '',
      panNo: '',
      pincode: '',
      gstStatus: '',
    });
    setGstSearchResult(null);
    setGstSearchError('');
  };

  const handleLogin = async () => {
    setRegError(null);
    setSuccessMessage(null);
    if (!email.trim() || !password.trim()) {
      Alert.alert('Required Fields', 'Please enter your email and password / PIN.');
      return;
    }
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await login(email.trim(), password, selectedRole);
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (err.message === 'Network Error' || !err.response) {
        Alert.alert(
          'Network Connection Error',
          `Cannot connect to:\n${serverUrl}\n\nPlease check:\n1. Your Laravel backend is running:\n   php artisan serve --host=0.0.0.0 --port=8000\n2. Your phone and PC are on the same Wi-Fi network.`,
          [
            { text: 'Configure URL', onPress: () => { setTempUrl(serverUrl); setShowConfig(true); } },
            { text: 'OK' },
          ]
        );
      } else {
        const msg = err.response?.data?.message || err.message || 'Login failed.';
        Alert.alert('Sign In Failed', msg);
      }
    }
  };

  const handleRegisterSubmit = async () => {
    setRegError(null);
    setSuccessMessage(null);

    if (selectedRole === 'distributor') {
      const cleanGstin = String(regForm.gstin || '').trim().toUpperCase();
      if (!cleanGstin || !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(cleanGstin)) {
        const msg = 'Please enter a valid 15-character GSTIN (e.g. 21AABCU9603R1ZM).';
        setRegError(msg);
        Alert.alert('Validation Error', msg);
        return;
      }
      if (gstSearchResult?.is_registered_distributor) {
        const msg = `A distributor with GSTIN '${cleanGstin}' is already registered. Please sign in or contact Admin.`;
        setRegError(msg);
        Alert.alert('Validation Error', msg);
        return;
      }
    }

    if (!regForm.fullName.trim() || regForm.fullName.trim().length < 3) {
      const msg = 'Please enter your full name (minimum 3 characters).';
      setRegError(msg);
      Alert.alert('Validation Error', msg);
      return;
    }

    if (!regForm.email.trim() || !regForm.email.includes('@')) {
      const msg = 'Please enter a valid email address (e.g. name@domain.com).';
      setRegError(msg);
      Alert.alert('Validation Error', msg);
      return;
    }

    if (!regForm.password || regForm.password.length < 6) {
      const msg = 'Password must contain at least 6 characters.';
      setRegError(msg);
      Alert.alert('Validation Error', msg);
      return;
    }

    if (regForm.password !== regForm.confirmPassword) {
      const msg = 'Passwords do not match. Please re-enter your password.';
      setRegError(msg);
      Alert.alert('Validation Error', msg);
      return;
    }

    if (!regForm.phone.trim() || regForm.phone.trim().length < 10) {
      const msg = 'Please enter a valid 10-digit contact mobile number.';
      setRegError(msg);
      Alert.alert('Validation Error', msg);
      return;
    }

    if (!regForm.companyName.trim()) {
      const msg =
        selectedRole === 'distributor'
          ? 'Please provide your Company or Dealership name.'
          : selectedRole === 'vendor'
            ? 'Please provide your Vendor Business / Shop name.'
            : 'Please provide your Operating Depot Station name.';
      setRegError(msg);
      Alert.alert('Validation Error', msg);
      return;
    }

    if (!regForm.location.trim()) {
      const msg =
        selectedRole === 'distributor'
          ? 'Please provide your Operating City / Territory.'
          : 'Please provide your Operating Station Territory.';
      setRegError(msg);
      Alert.alert('Validation Error', msg);
      return;
    }

    try {
      setRegLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const response = await AuthAPI.register({
        fullName: regForm.fullName.trim(),
        email: regForm.email.trim(),
        password: regForm.password,
        role: selectedRole,
        companyName: regForm.companyName.trim(),
        phone: regForm.phone.trim(),
        gstin: regForm.gstin ? regForm.gstin.trim() : null,
        location: regForm.location ? regForm.location.trim() : null,
        address: regForm.address || null,
        business_type: regForm.businessType || null,
        registration_date: regForm.registrationDate || null,
        pan_no: regForm.panNo || null,
        pincode: regForm.pincode || null,
        gst_status: regForm.gstStatus || 'Active',
      });

      if (response?.pending_approval || response?.status === 'pending' || !response?.token) {
        const pendingMsg = response?.message || 'Pending for account activation. Your account is awaiting Admin approval.';
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const registeredEmail = regForm.email.trim();
        resetRegForm();
        setAuthMode('login');
        setEmail(registeredEmail);
        setPassword('');
        setSuccessMessage(pendingMsg);
        Alert.alert('Registration Submitted', pendingMsg);
        return;
      }

      // Fallback if backend ever issues immediate token
      if (response?.token && response?.user) {
        await login(regForm.email.trim(), regForm.password, selectedRole);
      }
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (err.message === 'Network Error' || !err.response) {
        Alert.alert(
          'Network Connection Error',
          `Cannot connect to:\n${serverUrl}\n\nPlease check:\n1. Your Laravel backend is running:\n   php artisan serve --host=0.0.0.0 --port=8000\n2. Your phone and PC are on the same Wi-Fi network.`,
          [
            { text: 'Configure URL', onPress: () => { setTempUrl(serverUrl); setShowConfig(true); } },
            { text: 'OK' },
          ]
        );
      } else {
        const msg = err.response?.data?.message || err.message || 'Registration failed. Please check the fields and try again.';
        setRegError(msg);
        Alert.alert('Registration Error', msg);
      }
    } finally {
      setRegLoading(false);
    }
  };

  const fillQuickDemo = (role: 'operator' | 'distributor' | 'vendor') => {
    Haptics.selectionAsync();
    setSelectedRole(role);
    setEmail(roleMeta[role].demoEmail);
    setPassword('password');
  };

  const handleSaveServerUrl = async () => {
    if (!tempUrl.trim()) return;
    await setServerUrl(tempUrl.trim());
    setShowConfig(false);
    Alert.alert('Updated', 'API Base URL updated successfully.');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: bgPage }]}
    >
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, 12) + 6,
            justifyContent: onBack ? 'space-between' : 'flex-end',
          },
        ]}
      >
        {onBack && (
          <TouchableOpacity
            style={[
              styles.backToSiteBtn,
              {
                backgroundColor: isDark ? 'rgba(0, 200, 245, 0.1)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(0, 200, 245, 0.35)' : colors.borderDark,
              },
            ]}
            onPress={onBack}
            activeOpacity={0.75}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={16} color={linkColor} />
            <Text style={[styles.backToSiteText, { color: linkColor }]}>Back to Website</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.backToSiteBtn,
            {
              backgroundColor: isDark ? 'rgba(0, 200, 245, 0.1)' : '#FFFFFF',
              borderColor: isDark ? 'rgba(0, 200, 245, 0.35)' : colors.borderDark,
            },
          ]}
          onPress={() => {
            Haptics.selectionAsync();
            toggleTheme();
          }}
          activeOpacity={0.75}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={15}
            color={isDark ? '#FBBF24' : '#0066FF'}
          />
          <Text style={[styles.backToSiteText, { color: isDark ? '#00C8F5' : colors.text }]}>
            {isDark ? 'Light' : 'Dark'}
          </Text>
        </TouchableOpacity>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 20 }
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Brand Header with Web Logo */}
        <View style={styles.header}>
          <Logo size="medium" style={styles.logoWrapper} />
          <Text style={[styles.portalTitle, { color: textHeading }]}>
            {authMode === 'login' ? 'Portal Login' : 'Registration'}
          </Text>
          <Text style={[styles.portalSubtitle, { color: textMuted }]}>
            Industrial DEF Dispensing & Wholesale Terminal
          </Text>
        </View>

        {/* Login / Register Mode Switcher Pill (matching Web) */}
        <View style={styles.modeSwitcherWrap}>
          <View style={[styles.modeSwitcherPill, { backgroundColor: pillBg, borderColor: pillBorder }]}>
            <TouchableOpacity
              style={[styles.modeBtn, authMode === 'login' && styles.modeBtnActive]}
              onPress={() => {
                Haptics.selectionAsync();
                setAuthMode('login');
                setRegError(null);
              }}
            >
              <Ionicons
                name="log-in-outline"
                size={14}
                color={authMode === 'login' ? '#FFFFFF' : textMuted}
              />
              <Text style={[styles.modeBtnText, { color: textMuted }, authMode === 'login' && styles.modeBtnTextActive]}>
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, authMode === 'register' && styles.modeBtnActive]}
              onPress={() => {
                Haptics.selectionAsync();
                setAuthMode('register');
                setRegError(null);
                setSuccessMessage(null);
              }}
            >
              <Ionicons
                name="person-add-outline"
                size={14}
                color={authMode === 'register' ? '#FFFFFF' : textMuted}
              />
              <Text style={[styles.modeBtnText, { color: textMuted }, authMode === 'register' && styles.modeBtnTextActive]}>
                Register
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Role Tabs for Mobile (Sales Operator, Distributor, Vendor) */}
        <View style={[styles.roleTabsContainer, { backgroundColor: pillBg, borderColor: pillBorder }]}>
          {(['operator', 'distributor', 'vendor'] as const).map((r) => {
            const isActive = selectedRole === r;
            const meta = roleMeta[r];
            return (
              <TouchableOpacity
                key={r}
                style={[styles.roleTab, isActive && styles.roleTabActive]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setSelectedRole(r);
                  setRegError(null);
                }}
              >
                <Ionicons
                  name={meta.icon}
                  size={15}
                  color={isActive ? '#fff' : textMuted}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.roleTabText, { color: textMuted }, isActive && styles.roleTabTextActive]}>
                  {r === 'operator' ? 'OPERATOR' : r === 'distributor' ? 'DISTRIBUTOR' : 'VENDOR'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Active Role Info Banner (matching Web) */}
        <View style={[styles.roleBanner, { backgroundColor: bannerBg }]}>
          <Text style={[styles.roleBannerTitle, { color: bannerTitleColor }]}>
            {authMode === 'login'
              ? roleMeta[selectedRole].title
              : `Register as ${selectedRole.toUpperCase()}`}
          </Text>
          <Text style={[styles.roleBannerSub, { color: textMuted }]}>
            {authMode === 'login'
              ? roleMeta[selectedRole].subtitle
              : selectedRole === 'distributor'
                ? 'Get wholesale pricing, digital CoA downloads, and priority factory tanker delivery.'
                : selectedRole === 'vendor'
                  ? 'Submit your vendor details for Admin approval to record purchase and sales entries.'
                  : 'Issue retail invoices, thermal receipts, and real-time dispenser counter sync.'}
          </Text>
        </View>

        {/* Inline Success / Error Alerts */}
        {successMessage && (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle-outline" size={16} color={isDark ? '#34D399' : '#059669'} />
            <Text style={[styles.successBannerText, { color: isDark ? '#34D399' : '#065F46' }]}>
              {successMessage}
            </Text>
          </View>
        )}
        {regError && authMode === 'register' && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color={isDark ? '#F87171' : '#DC2626'} />
            <Text style={[styles.errorBannerText, { color: isDark ? '#F87171' : '#991B1B' }]}>
              {regError}
            </Text>
          </View>
        )}

        {/* Form Card */}
        <View style={[styles.card, { backgroundColor: bgCard, borderColor: cardBorder }]}>
          {authMode === 'login' ? (
            <>
              <Text style={[styles.inputLabel, { color: textLabel }]}>
                {selectedRole === 'operator' ? 'Operator ID / Email' : 'Email Address'} *
              </Text>
              <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Ionicons name="mail-outline" size={18} color={textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: textHeading }]}
                  placeholder="e.g. operator@ultrablue.in"
                  placeholderTextColor={textMuted}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <Text style={[styles.inputLabel, { color: textLabel }]}>
                {selectedRole === 'operator' ? 'Terminal PIN / Password' : 'Password'} *
              </Text>
              <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Ionicons name="lock-closed-outline" size={18} color={textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: textHeading }]}
                  placeholder="••••••••"
                  placeholderTextColor={textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={textMuted}
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
                onPress={handleLogin}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <View style={styles.buttonInner}>
                    <Ionicons name="log-in-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.submitButtonText}>
                      Sign In to {selectedRole === 'operator' ? 'POS Terminal' : selectedRole === 'vendor' ? 'Vendor Portal' : 'B2B Wholesale Portal'}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.switchAuthRow}>
                <Text style={[styles.switchAuthText, { color: textMuted }]}>Don't have an account? </Text>
                <TouchableOpacity
                  onPress={() => {
                    Haptics.selectionAsync();
                    setAuthMode('register');
                    setRegError(null);
                    setSuccessMessage(null);
                  }}
                >
                  <Text style={[styles.switchAuthLink, { color: linkColor }]}>
                    Register as {selectedRole.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              {/* DISTRIBUTOR GSTIN INPUT WITH REAL-TIME VERIFICATION */}
              {selectedRole === 'distributor' && (
                <View style={{ marginBottom: 4 }}>
                  <View style={styles.labelRow}>
                    <Text style={[styles.inputLabel, { color: textLabel }]}>GSTIN Number *</Text>
                    {isGstSearching && (
                      <View style={styles.gstStatusRow}>
                        <ActivityIndicator size="small" color={linkColor} />
                        <Text style={[styles.gstVerifyingText, { color: linkColor }]}>Verifying GST...</Text>
                      </View>
                    )}
                    {!isGstSearching && gstSearchResult && !gstSearchResult.is_registered_distributor && (
                      <View style={styles.gstStatusRow}>
                        <Ionicons name="checkmark-circle" size={14} color="#22C55E" />
                        <Text style={styles.gstVerifiedText}>Verified</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.gstRow}>
                    <View style={[styles.inputWrapper, { flex: 1, marginBottom: 0, backgroundColor: inputBg, borderColor: inputBorder }]}>
                      <Ionicons name="document-text-outline" size={17} color={textMuted} style={styles.inputIcon} />
                      <TextInput
                        style={[styles.input, { color: textHeading }]}
                        placeholder="15-char GSTIN (e.g. 21BJAPS2406L1ZG)"
                        placeholderTextColor={textMuted}
                        maxLength={15}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        value={regForm.gstin}
                        onChangeText={(text) => {
                          const val = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
                          setRegForm((prev) => ({ ...prev, gstin: val }));
                          setGstSearchError('');
                          if (val.length === 15 && /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(val)) {
                            handleGstLookup(val);
                          } else if (val.length < 15) {
                            setGstSearchResult(null);
                          }
                        }}
                        onBlur={() => {
                          if (regForm.gstin && regForm.gstin.length === 15 && !gstSearchResult && !isGstSearching) {
                            handleGstLookup(regForm.gstin);
                          }
                        }}
                      />
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.gstVerifyBtn,
                        (isGstSearching || !regForm.gstin || regForm.gstin.length < 5) && styles.submitButtonDisabled,
                      ]}
                      disabled={isGstSearching || !regForm.gstin || regForm.gstin.length < 5}
                      onPress={() => handleGstLookup(regForm.gstin)}
                    >
                      {isGstSearching ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <Ionicons name="search" size={14} color="#fff" />
                          <Text style={styles.gstVerifyBtnText}>Verify</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>

                  {!!gstSearchError && (
                    <Text style={styles.gstErrorText}>{gstSearchError}</Text>
                  )}
                  <View style={{ height: 14 }} />
                </View>
              )}

              <Text style={[styles.inputLabel, { color: textLabel }]}>Full Name *</Text>
              <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Ionicons name="person-outline" size={18} color={textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: textHeading }]}
                  placeholder="e.g. Subrat Das"
                  placeholderTextColor={textMuted}
                  value={regForm.fullName}
                  onChangeText={(v) => setRegForm((prev) => ({ ...prev, fullName: v }))}
                />
              </View>

              <View style={styles.labelRow}>
                <Text style={[styles.inputLabel, { color: textLabel }]}>
                  {selectedRole === 'distributor'
                    ? 'Company Name *'
                    : selectedRole === 'vendor'
                      ? 'Business / Shop Name *'
                      : 'Assigned Depot *'}
                </Text>
                {selectedRole === 'distributor' && gstSearchResult && (
                  <Text style={styles.gstFromText}>✓ From GST</Text>
                )}
              </View>
              {selectedRole === 'operator' ? (
                <TouchableOpacity
                  style={[styles.inputWrapper, { justifyContent: 'space-between', paddingVertical: 13, backgroundColor: inputBg, borderColor: inputBorder }]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    if (depots.length === 0 && !depotsLoading) {
                      loadDepots();
                    }
                    setShowDepotPicker(true);
                  }}
                  activeOpacity={0.75}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                    <Ionicons name="business-outline" size={18} color={textMuted} style={styles.inputIcon} />
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 14,
                        color: regForm.companyName ? textHeading : textMuted,
                      }}
                      numberOfLines={1}
                    >
                      {regForm.companyName || (depotsLoading ? 'Loading depots...' : 'Select Assigned Depot *')}
                    </Text>
                  </View>
                  {depotsLoading ? (
                    <ActivityIndicator size="small" color={linkColor} />
                  ) : (
                    <Ionicons name="chevron-down" size={18} color={textMuted} />
                  )}
                </TouchableOpacity>
              ) : (
                <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="business-outline" size={18} color={textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: textHeading }]}
                    placeholder={
                      selectedRole === 'distributor'
                        ? 'e.g. Shree Ganesh Fleet Logistics'
                        : 'e.g. Maa Tarini Auto Spares'
                    }
                    placeholderTextColor={textMuted}
                    value={regForm.companyName}
                    onChangeText={(v) => setRegForm((prev) => ({ ...prev, companyName: v }))}
                  />
                </View>
              )}

              <Text style={[styles.inputLabel, { color: textLabel }]}>Email Address *</Text>
              <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Ionicons name="mail-outline" size={18} color={textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: textHeading }]}
                  placeholder="user@domain.com"
                  placeholderTextColor={textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={regForm.email}
                  onChangeText={(v) => setRegForm((prev) => ({ ...prev, email: v }))}
                />
              </View>

              <Text style={[styles.inputLabel, { color: textLabel }]}>Mobile Number *</Text>
              <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Ionicons name="call-outline" size={18} color={textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: textHeading }]}
                  placeholder="+91 98765 43210"
                  placeholderTextColor={textMuted}
                  keyboardType="phone-pad"
                  value={regForm.phone}
                  onChangeText={(v) => setRegForm((prev) => ({ ...prev, phone: v }))}
                />
              </View>

              <Text style={[styles.inputLabel, { color: textLabel }]}>
                {selectedRole === 'distributor' ? 'Operating City / Territory *' : 'Operating Station Territory *'}
              </Text>
              <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Ionicons name="location-outline" size={18} color={textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: textHeading }]}
                  placeholder={selectedRole === 'distributor' ? 'e.g. Cuttack, Odisha' : 'e.g. Bhadrak Station #01'}
                  placeholderTextColor={textMuted}
                  value={regForm.location}
                  onChangeText={(v) => setRegForm((prev) => ({ ...prev, location: v }))}
                />
              </View>

              <Text style={[styles.inputLabel, { color: textLabel }]}>Password (min 6 chars) *</Text>
              <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Ionicons name="lock-closed-outline" size={18} color={textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: textHeading }]}
                  placeholder="••••••••"
                  placeholderTextColor={textMuted}
                  secureTextEntry={!showRegPassword}
                  value={regForm.password}
                  onChangeText={(v) => setRegForm((prev) => ({ ...prev, password: v }))}
                />
                <TouchableOpacity
                  onPress={() => setShowRegPassword((prev) => !prev)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={showRegPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={textMuted}
                  />
                </TouchableOpacity>
              </View>

              <Text style={[styles.inputLabel, { color: textLabel }]}>Confirm Password *</Text>
              <View style={[styles.inputWrapper, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                <Ionicons name="lock-closed-outline" size={18} color={textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: textHeading }]}
                  placeholder="••••••••"
                  placeholderTextColor={textMuted}
                  secureTextEntry={!showConfirmPassword}
                  value={regForm.confirmPassword}
                  onChangeText={(v) => setRegForm((prev) => ({ ...prev, confirmPassword: v }))}
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword((prev) => !prev)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={textMuted}
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.submitButton, regLoading && styles.submitButtonDisabled]}
                onPress={handleRegisterSubmit}
                disabled={regLoading}
              >
                {regLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <View style={styles.buttonInner}>
                    <Ionicons name="person-add-outline" size={18} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.submitButtonText}>
                      Register as {selectedRole.toUpperCase()}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.switchAuthRow}>
                <Text style={[styles.switchAuthText, { color: textMuted }]}>Already have an account? </Text>
                <TouchableOpacity
                  onPress={() => {
                    Haptics.selectionAsync();
                    setAuthMode('login');
                    setRegError(null);
                  }}
                >
                  <Text style={[styles.switchAuthLink, { color: linkColor }]}>Sign In here</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>

        <TouchableOpacity
          onPress={() => setShowPrivacy(true)}
          style={{ alignSelf: 'center', marginTop: 18, paddingVertical: 6 }}
        >
          <Text style={{ color: textMuted, fontSize: 12, fontWeight: '600', textDecorationLine: 'underline' }}>
            Privacy Policy
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <PrivacyPolicyModal visible={showPrivacy} onClose={() => setShowPrivacy(false)} />

      {/* Admin-Configured Depot Picker Modal */}
      <Modal visible={showDepotPicker} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '75%', backgroundColor: bgCard, borderColor: cardBorder }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={[styles.modalTitle, { color: textHeading }]}>Select Assigned Depot</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <TouchableOpacity onPress={loadDepots} disabled={depotsLoading}>
                  <Ionicons name="refresh" size={20} color={linkColor} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowDepotPicker(false)}>
                  <Ionicons name="close" size={22} color={textMuted} />
                </TouchableOpacity>
              </View>
            </View>
            <Text style={[styles.modalSubtitle, { marginBottom: 12, color: textMuted }]}>
              Choose an active depot configured by Admin.
            </Text>

            {depotsLoading ? (
              <View style={{ paddingVertical: 30, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={linkColor} />
                <Text style={{ color: textMuted, fontSize: 12, marginTop: 10 }}>Loading depots...</Text>
              </View>
            ) : depotsError ? (
              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginBottom: 12 }}>
                  {depotsError}
                </Text>
                <TouchableOpacity style={[styles.modalBtn, styles.modalBtnSave]} onPress={loadDepots}>
                  <Text style={styles.modalBtnTextSave}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : depots.length === 0 ? (
              <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                <Text style={{ color: textMuted, fontSize: 13, textAlign: 'center' }}>
                  No active depots found. Please ask Admin to configure a depot first.
                </Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 340 }}>
                {depots.map((depot) => {
                  const isSelected = regForm.companyName === depot.name;
                  const subParts = [depot.city, depot.state].filter(Boolean).join(', ');
                  return (
                    <TouchableOpacity
                      key={String(depot.id)}
                      style={[
                        styles.depotOption,
                        { backgroundColor: inputBg, borderColor: inputBorder },
                        isSelected && styles.depotOptionSelected,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setRegForm((prev) => ({
                          ...prev,
                          companyName: depot.name,
                          location: !prev.location && subParts ? subParts : prev.location,
                        }));
                        setShowDepotPicker(false);
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.depotOptionTitle, { color: textHeading }]}>
                          {depot.name}
                        </Text>
                        {!!subParts && (
                          <Text style={[styles.depotOptionSub, { color: textMuted }]}>{subParts}</Text>
                        )}
                      </View>
                      {isSelected && (
                        <Ionicons name="checkmark-circle" size={20} color={linkColor} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Server IP Config Modal */}
      <Modal visible={showConfig} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: bgCard, borderColor: cardBorder }]}>
            <Text style={[styles.modalTitle, { color: textHeading }]}>Backend Server API URL</Text>
            <Text style={[styles.modalSubtitle, { color: textMuted }]}>
              Ensure your computer's Wi-Fi IP is entered (e.g. http://192.168.1.9:8000/api) and Laravel is started with:
              {"\n"}`php artisan serve --host=0.0.0.0 --port=8000`
            </Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: inputBg, borderColor: inputBorder, color: textHeading }]}
              value={tempUrl}
              onChangeText={setTempUrl}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://192.168.1.9:8000/api"
              placeholderTextColor={textMuted}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnCancel, !isDark && { backgroundColor: '#E2E8F0' }]}
                onPress={() => setShowConfig(false)}
              >
                <Text style={[styles.modalBtnTextCancel, { color: textMuted }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSave]}
                onPress={handleSaveServerUrl}
              >
                <Text style={styles.modalBtnTextSave}>Save & Reconnect</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A1A2F', // Deep Midnight Navy matching Web Login
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },
  topBar: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backToSiteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 200, 245, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0, 200, 245, 0.35)',
  },
  backToSiteText: {
    color: '#00C8F5',
    fontSize: 13,
    fontWeight: '700',
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoWrapper: {
    marginBottom: 14,
  },
  portalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  portalSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
    textAlign: 'center',
  },
  roleTabsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  roleTab: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  roleTabActive: {
    backgroundColor: '#0066FF', // UltraBlue Accent Blue
  },
  roleTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  roleTabTextActive: {
    color: '#FFFFFF',
  },
  roleBanner: {
    backgroundColor: 'rgba(0, 102, 255, 0.12)',
    borderLeftWidth: 4,
    borderLeftColor: '#0066FF',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  roleBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#60A5FA',
  },
  roleBannerSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
    lineHeight: 16,
  },
  card: {
    backgroundColor: '#0F2744',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#CBD5E1',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    height: 46,
    fontSize: 14,
    color: '#FFFFFF',
  },
  submitButton: {
    backgroundColor: '#0066FF',
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  demoSection: {
    marginTop: 18,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    paddingTop: 12,
  },
  demoLabel: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 8,
  },
  demoButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  demoBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  demoBtnActive: {
    backgroundColor: 'rgba(0, 102, 255, 0.25)',
    borderColor: '#0066FF',
  },
  demoBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  demoBtnTextActive: {
    color: '#60A5FA',
    fontWeight: 'bold',
  },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    maxWidth: '90%',
  },
  serverPillText: {
    fontSize: 11,
    color: '#94A3B8',
    maxWidth: 220,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#0F2744',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 16,
    lineHeight: 18,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: '#FFFFFF',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    marginBottom: 18,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  modalBtnCancel: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  modalBtnSave: {
    backgroundColor: '#0066FF',
  },
  modalBtnTextCancel: {
    color: '#94A3B8',
    fontWeight: '600',
  },
  modalBtnTextSave: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  modeSwitcherWrap: {
    alignItems: 'center',
    marginBottom: 14,
  },
  modeSwitcherPill: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 18,
    borderRadius: 20,
  },
  modeBtnActive: {
    backgroundColor: '#0066FF',
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  modeBtnTextActive: {
    color: '#FFFFFF',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  successBannerText: {
    flex: 1,
    color: '#34D399',
    fontSize: 12,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  errorBannerText: {
    flex: 1,
    color: '#F87171',
    fontSize: 12,
    fontWeight: '600',
  },
  switchAuthRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
  },
  switchAuthText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  switchAuthLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00C8F5',
    textDecorationLine: 'underline',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  gstStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  gstVerifyingText: {
    fontSize: 11,
    color: '#00C8F5',
    fontWeight: '600',
  },
  gstVerifiedText: {
    fontSize: 11,
    color: '#22C55E',
    fontWeight: '700',
  },
  gstFromText: {
    fontSize: 11,
    color: '#22C55E',
    fontWeight: '700',
    marginBottom: 6,
  },
  gstRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gstVerifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#008FE0',
    borderRadius: 10,
    height: 48,
    paddingHorizontal: 14,
  },
  gstVerifyBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  gstErrorText: {
    fontSize: 11,
    color: '#F87171',
    marginTop: 5,
  },
  depotOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    marginBottom: 8,
  },
  depotOptionSelected: {
    borderColor: '#00C8F5',
    backgroundColor: 'rgba(0, 200, 245, 0.14)',
  },
  depotOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  depotOptionSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
});
