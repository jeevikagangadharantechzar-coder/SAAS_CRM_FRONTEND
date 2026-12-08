import { useState, useEffect } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { validateForm, requiredFields, requiredString } from "../../utils/formValidation";

const zoomRequiredSchema = requiredFields({
  clientId: requiredString("Client ID"),
  clientSecret: requiredString("Client Secret"),
  accountId: requiredString("Account ID"),
  hostUserId: requiredString("Host User ID"),
});
import { UploadCloud, Save, Image, Globe, Bookmark, Send, Video, CheckCircle, XCircle, Trash2, MapPin, CreditCard, FileText, Shield, Sun } from "react-feather";
import MfaSetupModal from "../../components/MfaSetupModal";
import { ThemeToggle } from "../../theme";
import { INDIAN_STATES } from "../../constants/indianStates";
import { refreshGlobalSettings } from "../../utils/globalSettings";
import LeadAssignmentCard from "./LeadAssignmentCard";

const authHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
});

export default function Settings() {
  const API_URL = import.meta.env.VITE_API_URL;
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const hasZoomMeetings = (() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      return user?.planFeatures?.zoom_meetings !== false;
    } catch {
      return true;
    }
  })();

  const isSalesPerson = (() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      return user?.role?.name?.toLowerCase() === "sales";
    } catch {
      return false;
    }
  })();

  const isAdmin = (() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      return user?.role?.name?.toLowerCase() === "admin";
    } catch {
      return false;
    }
  })();

  const [logo, setLogo] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [logoDark, setLogoDark] = useState(null);
  const [selectedDarkFile, setSelectedDarkFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [favicon, setFavicon] = useState(null);
  const [selectedFavicon, setSelectedFavicon] = useState(null);

  // New Invoice Settings states
  const [invoiceLogo, setInvoiceLogo] = useState(null);
  const [selectedInvoiceLogo, setSelectedInvoiceLogo] = useState(null);
  const [tenantName, setTenantName] = useState("");

  // Business details shown on invoices
  const [businessDetails, setBusinessDetails] = useState({
    address: "", phone: "", email: "", taxIdLabel: "Tax ID", taxId: "", extraTaxIds: [], state: "", defaultSacCode: "",
    invoicePrefix: "TZI-", invoiceStartNumber: "0001",
  });

  // Bank details shown on invoices
  const [bankDetails, setBankDetails] = useState({
    accountName: "", accountNumber: "", bankName: "", ifsc: "", swift: "", branch: "",
  });

  // Invoice terms & conditions footer text
  const [termsAndConditions, setTermsAndConditions] = useState("");

  // Gmail account connected (via OAuth) for sending invoices
  const [invoiceGmailEmail, setInvoiceGmailEmail] = useState(null);
  const [connectingGmail, setConnectingGmail] = useState(false);

  // Zoom Integration states
  const [zoomStatus, setZoomStatus] = useState({ connected: false, connectedAt: null });
  const [zoomForm, setZoomForm] = useState({ clientId: "", clientSecret: "", accountId: "", hostUserId: "" });
  const [zoomSaving, setZoomSaving] = useState(false);

  // MFA state
  const [isMfaModalOpen, setIsMfaModalOpen] = useState(false);
  const [mfaActionMsg, setMfaActionMsg] = useState("");
  const [isMfaEnabled, setIsMfaEnabled] = useState(false);

  // Fetch current settings
  useEffect(() => {
    fetchSettings();
    fetchZoomStatus();
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/users/me`, authHeader());
      setIsMfaEnabled(data.isMfaEnabled || false);
    } catch (err) {
      console.error(err);
    }
  };

  /* ── Zoom Integration Functions ─────────────────────── */
  const fetchZoomStatus = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/zoom-integration`, authHeader());
      setZoomStatus(data);
      setZoomForm((f) => ({
        ...f,
        clientId: data.clientId || "",
        accountId: data.accountId || "",
        hostUserId: data.hostUserId || "",
      }));
    } catch (err) {
      console.error(err);
    }
  };

  const handleZoomFieldChange = (field, value) =>
    setZoomForm((f) => ({ ...f, [field]: value }));

  const handleZoomSave = async () => {
    // Mandatory fields — the toast names every missing one.
    if (!validateForm(zoomRequiredSchema, zoomForm).success) return;
    try {
      setZoomSaving(true);
      await axios.post(`${API_URL}/zoom-integration`, zoomForm, authHeader());
      toast.success("Zoom integration saved");
      setZoomForm((f) => ({ ...f, clientSecret: "" }));
      fetchZoomStatus();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save Zoom integration");
    } finally {
      setZoomSaving(false);
    }
  };

  const handleZoomRemove = async () => {
    if (!window.confirm("Remove Zoom integration? Existing Zoom meetings will keep their join links.")) return;
    try {
      await axios.delete(`${API_URL}/zoom-integration`, authHeader());
      toast.success("Zoom integration removed");
      setZoomForm({ clientId: "", clientSecret: "", accountId: "", hostUserId: "" });
      fetchZoomStatus();
    } catch {
      toast.error("Failed to remove");
    }
  };

  /* ── Fetch Settings Function ─────────────────────── */
  const fetchSettings = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/settings`);
      console.log("Settings response:", data);

      if (data?.companyName) {
        setCompanyName(data.companyName);
      }

      const baseUrl = API_URL.replace("/api", "");

      if (data?.logo) {
        const imageUrl = `${baseUrl}/${data.logo.replace(/\\/g, "/")}`;
        console.log("Final Logo URL:", imageUrl);
        setLogo(imageUrl);
      } else {
        setLogo(null);
      }
      setLogoDark(data?.logoDark ? `${baseUrl}/${data.logoDark.replace(/\\/g, "/")}` : null);
      if (data?.favicon) {
        const faviconUrl = `${baseUrl}/${data.favicon.replace(/\\/g, "/")}`;
        setFavicon(faviconUrl);
      } else {
        setFavicon(null);
      }
      if (data?.invoiceLogo) {
        const invoiceLogoUrl = `${baseUrl}/${data.invoiceLogo.replace(/\\/g, "/")}`;
        setInvoiceLogo(invoiceLogoUrl);
      } else {
        setInvoiceLogo(null);
      }

      setTenantName(data?.tenantName || "");

      setBusinessDetails({
        address: data?.address || "",
        phone: data?.phone || "",
        email: data?.email || "",
        taxIdLabel: data?.taxIdLabel || "Tax ID",
        taxId: data?.taxId || "",
        extraTaxIds: (data?.extraTaxIds || []).map((r) => ({ label: r.label || "", value: r.value || "" })),
        state: data?.state || "",
        defaultSacCode: data?.defaultSacCode || "",
        invoicePrefix: data?.invoicePrefix ?? "TZI-",
        invoiceStartNumber: data?.invoiceStartNumber || "0001",
      });
      // Older settings only have the combined IFSC/SWIFT value — place it in
      // whichever separate field it matches until the user saves the new ones.
      const bank = data?.bankDetails || {};
      const legacyCode = !bank.ifsc && !bank.swift ? (bank.ifscOrSwift || "").trim() : "";
      const legacyIsIfsc = /^[A-Z]{4}0[A-Z0-9]{6}$/i.test(legacyCode);
      setBankDetails({
        accountName: bank.accountName || "",
        accountNumber: bank.accountNumber || "",
        bankName: bank.bankName || "",
        ifsc: bank.ifsc || (legacyIsIfsc ? legacyCode : ""),
        swift: bank.swift || (!legacyIsIfsc ? legacyCode : ""),
        branch: bank.branch || "",
      });
      setTermsAndConditions(data?.termsAndConditions || "");
      setInvoiceGmailEmail(data?.invoiceSenderEmail || null);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load settings");
    }
  };

  // ─── URL params (OAuth callback from Connect Gmail) ───────────────────────
  useEffect(() => {
    const connected = searchParams.get("gmail_invoice_connected");
    const gmailError = searchParams.get("gmail_error");
    const returnedEmail = searchParams.get("email");

    if (connected === "1") {
      toast.success(`Gmail connected: ${returnedEmail || ""}`);
      if (returnedEmail) setInvoiceGmailEmail(returnedEmail);
      navigate(location.pathname, { replace: true });
      setConnectingGmail(false);
    }
    if (gmailError) {
      toast.error(searchParams.get("error") || "Error connecting Gmail.");
      navigate(location.pathname, { replace: true });
      setConnectingGmail(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  /* ── Handle Connect Invoice Gmail Function ─────────────────────── */
  const handleConnectInvoiceGmail = async () => {
    try {
      setConnectingGmail(true);
      const token = localStorage.getItem("token");
      const { data } = await axios.get(`${API_URL}/settings/invoice-email/connect-url`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      window.location.href = data.url;
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to start Gmail connection");
      setConnectingGmail(false);
    }
  };

  /* ── Handle Disconnect Invoice Gmail Function ─────────────────────── */
  const handleDisconnectInvoiceGmail = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      await axios.delete(`${API_URL}/settings/invoice-email`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Gmail disconnected");
      setInvoiceGmailEmail(null);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to disconnect");
    } finally {
      setLoading(false);
    }
  };

/* ── Handle File Change Function ─────────────────────── */
  const handleFileChange = (e) => {
    setSelectedFile(e.target.files[0]);
  };

/* ── Handle Logo Upload Function ─────────────────────── */
  // Uploads whichever logos were picked: light-theme → /settings/logo, dark-theme → /settings/logo-dark
  const handleUpload = async () => {
    if (!selectedFile && !selectedDarkFile) {
      toast.error("Please select a light or dark mode logo image");
      return;
    }

    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "multipart/form-data",
      };
      const send = (endpoint, file) => {
        const formData = new FormData();
        formData.append("logo", file);
        return axios.post(`${API_URL}/settings/${endpoint}`, formData, { headers });
      };

      if (selectedFile) await send("logo", selectedFile);
      if (selectedDarkFile) await send("logo-dark", selectedDarkFile);

      toast.success("Logo updated successfully!");
      setSelectedFile(null);
      setSelectedDarkFile(null);
      fetchSettings();
      refreshGlobalSettings();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Upload failed");
    } finally {
      setLoading(false);
    }
  };

/* ── Handle Company Name Update Function ─────────────────────── */
  const handleCompanyNameUpdate = async () => {
    if (!companyName.trim()) {
      toast.error("Company name cannot be empty");
      return;
    }

    try {
      const token = localStorage.getItem("token");

      await axios.put(
        `${API_URL}/settings/company-name`,
        { companyName },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast.success("Company name updated successfully!");
      document.title = companyName;
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Update failed");
    }
  };

/* ── Handle Favicon Change Function ─────────────────────── */
  const handleFaviconChange = (e) => {
    setSelectedFavicon(e.target.files[0]);
  };

  /* ── Handle Favicon Upload Function ─────────────────────── */
  const handleFaviconUpload = async () => {
    if (!selectedFavicon) {
      toast.error("Please select a favicon image");
      return;
    }

    try {
      setLoading(true);
      const token = localStorage.getItem("token");

      const formData = new FormData();
      formData.append("favicon", selectedFavicon);

      const { data } = await axios.post(`${API_URL}/settings/favicon`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      });

      toast.success("Favicon updated successfully!");
      setSelectedFavicon(null);

      const baseUrl = API_URL.replace("/api", "");
      const newFaviconUrl = `${baseUrl}/${data.data.favicon.replace(/\\/g, "/")}`;
      setFavicon(newFaviconUrl);

      const faviconElement = document.getElementById("dynamic-favicon");
      if (faviconElement) {
        faviconElement.href = newFaviconUrl;
      }
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Upload failed");
    } finally {
      setLoading(false);
    }
  };

  /* ── Handle Invoice Logo Change Function ─────────────────────── */
  const handleInvoiceLogoChange = (e) => {
    setSelectedInvoiceLogo(e.target.files[0]);
  };

  /* ── Handle Invoice Logo Upload Function ─────────────────────── */
  const handleInvoiceLogoUpload = async () => {
    if (!selectedInvoiceLogo) {
      toast.error("Please select an invoice logo image");
      return;
    }

    try {
      setLoading(true);
      const token = localStorage.getItem("token");

      const formData = new FormData();
      formData.append("logo", selectedInvoiceLogo);

      await axios.post(`${API_URL}/settings/invoice-logo`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      });

      toast.success("Invoice logo updated successfully!");
      setSelectedInvoiceLogo(null);
      fetchSettings();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Invoice logo upload failed");
    } finally {
      setLoading(false);
    }
  };

  /* ── Extra Tax ID Rows (Business Details) ─────────────────────── */
  const addExtraTaxId = () =>
    setBusinessDetails((p) => ({ ...p, extraTaxIds: [...p.extraTaxIds, { label: "", value: "" }] }));
  const updateExtraTaxId = (index, key, value) =>
    setBusinessDetails((p) => ({
      ...p,
      extraTaxIds: p.extraTaxIds.map((r, i) => (i === index ? { ...r, [key]: value } : r)),
    }));
  const removeExtraTaxId = (index) =>
    setBusinessDetails((p) => ({ ...p, extraTaxIds: p.extraTaxIds.filter((_, i) => i !== index) }));

  /* ── Handle Business Details Update Function ─────────────────────── */
  const handleBusinessDetailsUpdate = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      await axios.put(`${API_URL}/settings/business-details`, businessDetails, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Business details updated successfully!");
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  /* ── Handle Bank Details Update Function ─────────────────────── */
  const handleBankDetailsUpdate = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      await axios.put(`${API_URL}/settings/bank-details`, bankDetails, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Bank details updated successfully!");
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  /* ── Handle Terms & Conditions Update Function ─────────────────────── */
  const handleTermsUpdate = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      await axios.put(`${API_URL}/settings/terms`, { termsAndConditions }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Terms & conditions updated successfully!");
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white">
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
        
        {/* PAGE HEADER */}
        <div className="mb-6 sm:mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-100 rounded-xl">
              <Globe className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-gray-900">
                Company Settings
              </h1>
              <p className="text-base text-slate-600 mt-1">
                Customize your branding and browser display configuration.
              </p>
            </div>
          </div>
          <div className="h-1 w-20 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mt-2"></div>
        </div>

        {/* RESPONSIVE GRID - Changes based on screen size */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
          
          {/* ================= LOGO CARD ================= */}
          <div className="group bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-blue-200">
            
            <div className="space-y-4 sm:space-y-5 flex-1">
              {/* Header with icon */}
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="p-1.5 bg-blue-50 rounded-lg">
                      <Image className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                    </div>
                    <h2 className="text-slate-900">
                      Company Logo
                    </h2>
                  </div>
                  <p className="text-base text-slate-600">
                    Used across dashboards and reports
                  </p>
                </div>
                {logo && (
                  <span className="px-2 py-1 bg-green-50 text-green-600 text-xs rounded-full border border-green-200">
                    Active
                  </span>
                )}
              </div>

              {/* Light / Dark mode logos — previews use fixed backgrounds so each
                  shows exactly how it will look in that theme */}
              {[
                {
                  key: "light",
                  label: "Light mode logo",
                  hint: "Shown on the white sidebar",
                  src: logo,
                  previewBg: "#ffffff",
                  previewBorder: "#e5e7eb",
                  emptyText: "No logo uploaded",
                  emptyColor: "#6b7280",
                  selected: selectedFile,
                  onChange: handleFileChange,
                },
                {
                  key: "dark",
                  label: "Dark mode logo",
                  hint: "Shown on the black sidebar (uses light logo if empty)",
                  src: logoDark,
                  previewBg: "#000000",
                  previewBorder: "#2e2e2e",
                  emptyText: logo ? "Using light logo" : "No logo uploaded",
                  emptyColor: "#a8a8a8",
                  selected: selectedDarkFile,
                  onChange: (e) => setSelectedDarkFile(e.target.files[0]),
                },
              ].map((slot) => (
                <div key={slot.key} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs sm:text-sm font-medium text-gray-700">
                      {slot.label}
                    </label>
                    <span className="text-[11px] text-gray-500">{slot.hint}</span>
                  </div>
                  <div
                    className="h-20 sm:h-24 w-full flex items-center justify-center rounded-xl p-3 border-2"
                    style={{
                      backgroundColor: slot.previewBg,
                      borderColor: slot.previewBorder,
                      borderStyle: slot.src || slot.selected ? "solid" : "dashed",
                    }}
                  >
                    {slot.selected ? (
                      <img
                        src={URL.createObjectURL(slot.selected)}
                        alt={`${slot.label} (new)`}
                        className="h-full w-auto max-w-[200px] object-contain"
                      />
                    ) : slot.src ? (
                      <img
                        src={slot.src}
                        alt={slot.label}
                        className="h-full w-auto max-w-[200px] object-contain"
                      />
                    ) : slot.key === "dark" && logo ? (
                      <img
                        src={logo}
                        alt="Light logo used in dark mode"
                        className="h-full w-auto max-w-[200px] object-contain opacity-60"
                        title={slot.emptyText}
                      />
                    ) : (
                      <span className="text-xs sm:text-sm" style={{ color: slot.emptyColor }}>
                        {slot.emptyText}
                      </span>
                    )}
                  </div>
                  <input
                    key={`${slot.key}-${slot.src || "none"}`}
                    type="file"
                    accept="image/*"
                    onChange={slot.onChange}
                    className="w-full text-xs sm:text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-gray-200 rounded-lg p-1"
                  />
                </div>
              ))}
            </div>

            {/* Action Button */}
            <button
              onClick={handleUpload}
              disabled={loading}
              className="mt-4 sm:mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-blue-700 hover:to-blue-800 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
            >
              <UploadCloud size={16} className="sm:w-4 sm:h-4" />
              {loading ? "Uploading..." : "Update Logo"}
            </button>
          </div>

          {/* ================= FAVICON CARD ================= */}
          <div className="group bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-blue-200">
            
            <div className="space-y-4 sm:space-y-5 flex-1">
              {/* Header with icon */}
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="p-1.5 bg-purple-50 rounded-lg">
                      <Bookmark className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" />
                    </div>
                    <h2 className="text-slate-900">
                      Browser Favicon
                    </h2>
                  </div>
                  <p className="text-base text-slate-600">
                    Displayed in browser tabs
                  </p>
                </div>
                {favicon && (
                  <span className="px-2 py-1 bg-green-50 text-green-600 text-xs rounded-full border border-green-200">
                    Active
                  </span>
                )}
              </div>

              {/* Favicon Preview */}
              <div className="flex justify-center">
                {favicon ? (
                  <div className="relative group">
                    <img
                      src={favicon}
                      alt="Favicon"
                      className="h-14 w-14 sm:h-16 sm:w-16 object-contain border-2 border-gray-100 rounded-xl p-2 bg-gray-50 group-hover:border-purple-200 transition-all"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 rounded-xl transition-all"></div>
                  </div>
                ) : (
                  <div className="h-14 w-14 sm:h-16 sm:w-16 flex items-center justify-center border-2 border-dashed border-gray-200 rounded-xl bg-gray-50 text-gray-400">
                    <span className="text-xs">None</span>
                  </div>
                )}
              </div>

              {/* File Input */}
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  Upload new favicon
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFaviconChange}
                  className="w-full text-xs sm:text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100 border border-gray-200 rounded-lg p-1"
                />
              </div>
            </div>

            {/* Action Button */}
            <button
              onClick={handleFaviconUpload}
              disabled={loading}
              className="mt-4 sm:mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2.5 bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-purple-700 hover:to-purple-800 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
            >
              <UploadCloud size={16} className="sm:w-4 sm:h-4" />
              {loading ? "Uploading..." : "Update Favicon"}
            </button>
          </div>

          {/* ================= COMPANY NAME CARD ================= */}
          <div className="group bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-blue-200 md:col-span-2 lg:col-span-1">
            
            <div className="space-y-4 sm:space-y-5 flex-1">
              {/* Header with icon */}
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="p-1.5 bg-green-50 rounded-lg">
                      <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
                    </div>
                    <h2 className="text-slate-900">
                      Company Name
                    </h2>
                  </div>
                  <p className="text-base text-slate-600">
                    Appears in browser tab title
                  </p>
                </div>
                {companyName && (
                  <span className="px-2 py-1 bg-blue-50 text-blue-600 text-xs rounded-full border border-blue-200">
                    Active
                  </span>
                )}
              </div>

              {/* Input Field */}
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  Enter company name
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full border border-gray-300 p-2.5 sm:p-3 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
                  placeholder="e.g., Acme Corporation"
                />
                {companyName && (
                  <p className="text-xs text-gray-500">
                    Browser title will be: <span className="font-medium text-gray-700">{companyName}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Action Button */}
            <button
              onClick={handleCompanyNameUpdate}
              className="mt-4 sm:mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2.5 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-green-700 hover:to-green-800 transition shadow-md hover:shadow-lg"
            >
              <Save size={16} className="sm:w-4 sm:h-4" />
              Update Company Name
            </button>
          </div>

          {/* ================= INVOICE LOGO CARD ================= */}
          <div className="group bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-blue-200">
            
            <div className="space-y-4 sm:space-y-5 flex-1">
              {/* Header with icon */}
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="p-1.5 bg-indigo-50 rounded-lg">
                      <Image className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600" />
                    </div>
                    <h2 className="text-slate-900">
                      Message Template Logo
                    </h2>
                  </div>
                  <p className="text-base text-slate-600">
                    Used on PDF invoices, proposals, and email campaigns
                  </p>
                </div>
                {invoiceLogo && (
                  <span className="px-2 py-1 bg-green-50 text-green-600 text-xs rounded-full border border-green-200">
                    Active
                  </span>
                )}
              </div>

              {/* Invoice Logo Preview */}
              <div className="flex justify-center">
                {invoiceLogo ? (
                  <div className="relative group">
                    <img
                      src={invoiceLogo}
                      alt="Invoice Logo"
                      className="h-20 sm:h-24 w-auto max-w-[200px] object-contain border-2 border-gray-100 rounded-xl p-3 bg-gray-50 group-hover:border-indigo-200 transition-all"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 rounded-xl transition-all"></div>
                  </div>
                ) : (
                  <div className="h-20 sm:h-24 w-full max-w-[200px] flex items-center justify-center border-2 border-dashed border-gray-200 rounded-xl bg-gray-50 text-gray-400 text-sm">
                    <span className="text-xs sm:text-sm">Using main logo fallback</span>
                  </div>
                )}
              </div>

              {/* File Input */}
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  Upload invoice logo
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleInvoiceLogoChange}
                  className="w-full text-xs sm:text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 border border-gray-200 rounded-lg p-1"
                />
              </div>
            </div>

            {/* Action Button */}
            <button
              onClick={handleInvoiceLogoUpload}
              disabled={loading}
              className="mt-4 sm:mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-indigo-700 hover:to-indigo-800 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
            >
              <UploadCloud size={16} className="sm:w-4 sm:h-4" />
              {loading ? "Uploading..." : "Update Invoice Logo"}
            </button>
          </div>

          {/* ================= BUSINESS DETAILS CARD ================= */}
          <div className="group bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-blue-200">
            <div className="space-y-4 sm:space-y-5 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <div className="p-1.5 bg-orange-50 rounded-lg">
                  <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600" />
                </div>
                <div>
                  <h2 className="text-slate-900">Business Details</h2>
                  <p className="text-base text-slate-600">Shown on every invoice PDF</p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">Business Address</label>
                <textarea
                  rows="2"
                  value={businessDetails.address}
                  onChange={(e) => setBusinessDetails((p) => ({ ...p, address: e.target.value }))}
                  className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  placeholder="Street, City, State, ZIP, Country"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Phone</label>
                  <input
                    type="text"
                    value={businessDetails.phone}
                    onChange={(e) => setBusinessDetails((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Email</label>
                  <input
                    type="email"
                    value={businessDetails.email}
                    onChange={(e) => setBusinessDetails((p) => ({ ...p, email: e.target.value }))}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Tax ID Label</label>
                  <input
                    type="text"
                    value={businessDetails.taxIdLabel}
                    onChange={(e) => setBusinessDetails((p) => ({ ...p, taxIdLabel: e.target.value }))}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                    placeholder="e.g. GSTIN, VAT No., EIN"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Tax ID</label>
                  <input
                    type="text"
                    value={businessDetails.taxId}
                    onChange={(e) => setBusinessDetails((p) => ({ ...p, taxId: e.target.value }))}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
              {/* Additional label/value pairs (e.g. PAN, CIN) — printed under the Tax ID on invoices */}
              {businessDetails.extraTaxIds.map((row, index) => (
                <div key={index} className="grid grid-cols-2 gap-2">
                  <div className="space-y-2">
                    <label className="text-xs sm:text-sm font-medium text-gray-700">Label</label>
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) => updateExtraTaxId(index, "label", e.target.value)}
                      className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                      placeholder="e.g. PAN, CIN"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs sm:text-sm font-medium text-gray-700">Value</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={row.value}
                        onChange={(e) => updateExtraTaxId(index, "value", e.target.value)}
                        className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => removeExtraTaxId(index)}
                        className="px-2 text-red-500 hover:text-red-700"
                        title="Remove"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={addExtraTaxId}
                className="text-xs sm:text-sm font-medium text-orange-600 hover:text-orange-700"
              >
                + Add another label &amp; value
              </button>
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">State (for GST)</label>
                <select
                  value={businessDetails.state}
                  onChange={(e) => setBusinessDetails((p) => ({ ...p, state: e.target.value }))}
                  className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                >
                  <option value="">Select State</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500">
                  Used to decide CGST+SGST vs IGST on Indian invoices.
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">Default HSN/SAC Code</label>
                <input
                  type="text"
                  value={businessDetails.defaultSacCode}
                  onChange={(e) => setBusinessDetails((p) => ({ ...p, defaultSacCode: e.target.value }))}
                  className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  placeholder="e.g. 998314"
                />
                <p className="text-xs text-gray-500">
                  Prefilled on each new invoice item row. You can still change it per row.
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">Invoice Number Prefix</label>
                <input
                  type="text"
                  maxLength={20}
                  value={businessDetails.invoicePrefix}
                  onChange={(e) => setBusinessDetails((p) => ({ ...p, invoicePrefix: e.target.value.replace(/[^A-Za-z0-9\-_/#.]/g, "") }))}
                  className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  placeholder="e.g. TZI-"
                />
                <p className="text-xs text-gray-500">
                  Letters, numbers and - _ / # . (up to 20 characters).
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">Invoice Starting Number</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={9}
                  value={businessDetails.invoiceStartNumber}
                  onChange={(e) => setBusinessDetails((p) => ({ ...p, invoiceStartNumber: e.target.value.replace(/\D/g, "") }))}
                  className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  placeholder="e.g. 0001"
                />
                <p className="text-xs text-gray-500">
                  Numbering starts here: <span className="font-medium text-gray-700">{businessDetails.invoicePrefix}{businessDetails.invoiceStartNumber || "0001"}</span>
                  {" "}and counts up after that. Changing this restarts the numbering.
                </p>
              </div>
            </div>

            <button
              onClick={handleBusinessDetailsUpdate}
              disabled={loading}
              className="mt-4 sm:mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-orange-700 hover:to-orange-800 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
            >
              <Save size={16} className="sm:w-4 sm:h-4" />
              Save Business Details
            </button>
          </div>

          {/* ================= BANK DETAILS CARD ================= */}
          <div className="group bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-blue-200">
            <div className="space-y-4 sm:space-y-5 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <div className="p-1.5 bg-teal-50 rounded-lg">
                  <CreditCard className="w-4 h-4 sm:w-5 sm:h-5 text-teal-600" />
                </div>
                <div>
                  <h2 className="text-slate-900">Bank Details</h2>
                  <p className="text-base text-slate-600">Payment info shown on invoices</p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">Account Name</label>
                <input
                  type="text"
                  value={bankDetails.accountName}
                  onChange={(e) => setBankDetails((p) => ({ ...p, accountName: e.target.value }))}
                  className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Account Number</label>
                  <input
                    type="text"
                    value={bankDetails.accountNumber}
                    onChange={(e) => setBankDetails((p) => ({ ...p, accountNumber: e.target.value }))}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Bank Name</label>
                  <input
                    type="text"
                    value={bankDetails.bankName}
                    onChange={(e) => setBankDetails((p) => ({ ...p, bankName: e.target.value }))}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">IFSC Code</label>
                  <input
                    type="text"
                    value={bankDetails.ifsc}
                    onChange={(e) => setBankDetails((p) => ({ ...p, ifsc: e.target.value }))}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">SWIFT Code</label>
                  <input
                    type="text"
                    value={bankDetails.swift}
                    onChange={(e) => setBankDetails((p) => ({ ...p, swift: e.target.value }))}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-medium text-gray-700">Branch</label>
                <input
                  type="text"
                  value={bankDetails.branch}
                  onChange={(e) => setBankDetails((p) => ({ ...p, branch: e.target.value }))}
                  className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <button
              onClick={handleBankDetailsUpdate}
              disabled={loading}
              className="mt-4 sm:mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-teal-600 to-teal-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-teal-700 hover:to-teal-800 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
            >
              <Save size={16} className="sm:w-4 sm:h-4" />
              Save Bank Details
            </button>
          </div>

          {/* ================= TERMS & CONDITIONS CARD ================= */}
          <div className="group bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-blue-200">
            <div className="space-y-4 sm:space-y-5 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <div className="p-1.5 bg-pink-50 rounded-lg">
                  <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-pink-600" />
                </div>
                <div>
                  <h2 className="text-slate-900">Terms & Conditions</h2>
                  <p className="text-base text-slate-600">Footer text on every invoice</p>
                </div>
              </div>

              <div className="space-y-2">
                <textarea
                  rows="4"
                  value={termsAndConditions}
                  onChange={(e) => setTermsAndConditions(e.target.value)}
                  className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all"
                  placeholder="e.g. Payment due within 30 days."
                />
              </div>
            </div>

            <button
              onClick={handleTermsUpdate}
              disabled={loading}
              className="mt-4 sm:mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-pink-600 to-pink-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-pink-700 hover:to-pink-800 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
            >
              <Save size={16} className="sm:w-4 sm:h-4" />
              Save Terms
            </button>
          </div>

          {/* ================= INVOICE SENDING EMAIL CARD ================= */}
          <div className="group bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-blue-200">
            <div className="space-y-4 sm:space-y-5 flex-1">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 mb-1">
                  <div className="p-1.5 bg-cyan-50 rounded-lg">
                    <Send className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-600" />
                  </div>
                  <div>
                    <h2 className="text-slate-900">Invoice Sending Email</h2>
                    <p className="text-base text-slate-600">Send invoices from your own Gmail</p>
                  </div>
                </div>
                {invoiceGmailEmail && (
                  <span className="px-2 py-1 bg-green-50 text-green-600 text-xs rounded-full border border-green-200">
                    Connected
                  </span>
                )}
              </div>

              {invoiceGmailEmail ? (
                <div className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-lg p-3">
                  Sending as <span className="font-medium">{invoiceGmailEmail}</span>
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-gray-500">
                  Not connected — invoices currently send via the platform's shared mailbox. Connect your own Gmail so invoices come from your business.
                </p>
              )}
            </div>

            <div className="mt-4 sm:mt-6">
              {invoiceGmailEmail ? (
                <button
                  onClick={handleDisconnectInvoiceGmail}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-red-200 text-red-600 rounded-lg text-xs sm:text-sm font-medium hover:bg-red-50 transition disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  onClick={handleConnectInvoiceGmail}
                  disabled={connectingGmail}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-cyan-600 to-cyan-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-cyan-700 hover:to-cyan-800 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
                >
                  <Send size={16} className="sm:w-4 sm:h-4" />
                  {connectingGmail ? "Redirecting..." : "Connect Gmail"}
                </button>
              )}
            </div>
          </div>

          {/* ================= ZOOM INTEGRATION CARD ================= */}
          {hasZoomMeetings && (
          <div className="group bg-white rounded-xl sm:rounded-2xl border border-gray-200 p-4 sm:p-6 flex flex-col h-full transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-sky-200 md:col-span-2 lg:col-span-3">

            <div className="space-y-4 sm:space-y-5 flex-1">
              {/* Header with icon */}
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="p-1.5 bg-sky-50 rounded-lg">
                      <Video className="w-4 h-4 sm:w-5 sm:h-5 text-sky-600" />
                    </div>
                    <h2 className="text-slate-900">
                      Zoom Integration
                    </h2>
                  </div>
                  <p className="text-base text-slate-600">
                    Connect your own Zoom account so this workspace can auto-generate Zoom meetings.
                  </p>
                </div>
                {zoomStatus.connected && (
                  <span className="px-2 py-1 bg-green-50 text-green-600 text-xs rounded-full border border-green-200 shrink-0">
                    Active
                  </span>
                )}
              </div>

              {/* Status */}
              <div
                className={`flex items-center gap-3 p-3 sm:p-4 rounded-xl border ${
                  zoomStatus.connected ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
                }`}
              >
                {zoomStatus.connected ? (
                  <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-gray-400 shrink-0" />
                )}
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800">
                    {zoomStatus.connected ? "Zoom Connected" : "Not Connected"}
                  </p>
                  {zoomStatus.connectedAt && (
                    <p className="text-xs text-gray-500">
                      Connected on {new Date(zoomStatus.connectedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
                {zoomStatus.connected && (
                  <button
                    onClick={handleZoomRemove}
                    className="flex items-center gap-1.5 text-xs text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg border border-red-200 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>

              {/* Credential Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Client ID</label>
                  <input
                    type="text"
                    value={zoomForm.clientId}
                    onChange={(e) => handleZoomFieldChange("clientId", e.target.value)}
                    placeholder="Zoom app Client ID"
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Client Secret</label>
                  <input
                    type="password"
                    value={zoomForm.clientSecret}
                    onChange={(e) => handleZoomFieldChange("clientSecret", e.target.value)}
                    placeholder={zoomStatus.connected ? "Enter to update" : "Zoom app Client Secret"}
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Account ID</label>
                  <input
                    type="text"
                    value={zoomForm.accountId}
                    onChange={(e) => handleZoomFieldChange("accountId", e.target.value)}
                    placeholder="Zoom Account ID"
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs sm:text-sm font-medium text-gray-700">Host User ID</label>
                  <input
                    type="text"
                    value={zoomForm.hostUserId}
                    onChange={(e) => handleZoomFieldChange("hostUserId", e.target.value)}
                    placeholder="Zoom user email that hosts meetings"
                    className="w-full border border-gray-300 p-2.5 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Action Button */}
            <button
              onClick={handleZoomSave}
              disabled={zoomSaving}
              className="mt-4 sm:mt-6 w-full sm:w-auto sm:self-start flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-sky-600 to-sky-700 text-white rounded-lg text-xs sm:text-sm font-medium hover:from-sky-700 hover:to-sky-800 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
            >
              <Save size={16} className="sm:w-4 sm:h-4" />
              {zoomSaving ? "Saving..." : zoomStatus.connected ? "Update Zoom Integration" : "Save Zoom Integration"}
            </button>
          </div>
          )}

          {/* ================= LEAD ASSIGNMENT CARD (Admin only) ================= */}
          {isAdmin && <LeadAssignmentCard />}

          {/* Appearance (Light / Dark theme) */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-8 flex flex-col items-center text-center transition-all hover:shadow-md mt-6">
            <div className="p-3 sm:p-4 rounded-full mb-3 sm:mb-5 bg-sky-50">
              <Sun className="text-sky-500 w-6 h-6 sm:w-8 sm:h-8" />
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-gray-800 mb-1 sm:mb-2">Appearance</h3>
            <p className="text-xs sm:text-sm text-gray-500 max-w-sm mb-4 sm:mb-6">
              Choose a light or dark theme for the whole CRM, or follow your device setting.
            </p>
            <ThemeToggle variant="segmented" fullWidth className="max-w-sm" />
          </div>

          {/* MFA Settings Card */}
          {!isSalesPerson && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-8 flex flex-col items-center text-center transition-all hover:shadow-md mt-6 relative">
              {isMfaEnabled ? (
                <div className="absolute top-4 right-4 flex items-center gap-1.5 px-3 py-1 bg-green-50 text-green-700 text-xs font-bold rounded-full border border-green-200 shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                  Enabled
                </div>
              ) : (
                <div className="absolute top-4 right-4 flex items-center gap-1 px-3 py-1 bg-slate-50 text-slate-500 text-xs font-bold rounded-full border border-slate-200">
                  Disabled
                </div>
              )}
              
              <div className={`p-3 sm:p-4 rounded-full mb-3 sm:mb-5 ${isMfaEnabled ? 'bg-green-50' : 'bg-indigo-50'}`}>
                <Shield className={`${isMfaEnabled ? 'text-green-500' : 'text-indigo-500'} w-6 h-6 sm:w-8 sm:h-8`} />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-gray-800 mb-1 sm:mb-2">Two-Factor Authentication</h3>
              <p className="text-xs sm:text-sm text-gray-500 max-w-sm mb-4 sm:mb-6">
                Protect your account with an extra layer of security using an authenticator app.
              </p>
              {mfaActionMsg && (
                <p className={`text-sm mb-4 font-medium ${mfaActionMsg.includes('disabled') ? 'text-slate-600' : 'text-green-600'}`}>{mfaActionMsg}</p>
              )}
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                  onClick={() => setIsMfaModalOpen(true)}
                  className="flex items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
                >
                  Set Up MFA
                </button>
                <button
                  onClick={async () => {
                    try {
                      const token = localStorage.getItem("token");
                      const tenantSlug = localStorage.getItem("tenantSlug") || "";
                      await axios.post(`${API_URL}/users/mfa/disable`, {}, {
                        headers: { Authorization: `Bearer ${token}`, "x-tenant-slug": tenantSlug }
                      });
                      setMfaActionMsg("MFA disabled successfully");
                      setIsMfaEnabled(false);
                      toast.success("MFA disabled successfully");
                      setTimeout(() => setMfaActionMsg(""), 3000);
                    } catch (err) {
                      toast.error("Failed to disable MFA");
                    }
                  }}
                  className="flex items-center justify-center gap-2 px-6 py-2.5 bg-red-50 text-red-600 rounded-lg text-sm font-medium hover:bg-red-100 transition"
                >
                  Disable MFA
                </button>
              </div>
              <MfaSetupModal
                isOpen={isMfaModalOpen}
                onClose={() => setIsMfaModalOpen(false)}
                mfaEndpoint={`${API_URL}/mfa`}
                onComplete={() => {
                  setIsMfaModalOpen(false);
                  setIsMfaEnabled(true);
                  setMfaActionMsg("MFA successfully enabled");
                  toast.success("MFA successfully enabled");
                  setTimeout(() => setMfaActionMsg(""), 3000);
                }}
              />
            </div>
          )}
        </div>
        {/* Bottom spacing */}
        <div className="h-8 sm:h-12"></div>
      </div>
    </div>
  );
}