import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  ArrowLeft, MapPin, Phone, UploadCloud, CheckCircle2,
  AlertCircle, Trash2, Truck, Waves, Lightbulb, Droplets,
  Crosshair, Image, X, Sparkles, PlusCircle
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import { PageHeader } from '../components/common/PageHeader';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const RecenterMap = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng, map]);
  return null;
};

export const ReportIssuePage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addComplaint, checkDuplicates, portalContent } = useCivic();
  const { currentUser } = useAuth();
  const orgWards = Array.from(
    new Set([
      ...(portalContent?.orgSettings?.wards || []),
      ...(currentUser?.ward ? [currentUser.ward] : []),
    ])
  );

  const initialCat = searchParams.get('cat') || 'roads';

  const categoryMap = {
    garbage: 'Garbage',
    roads: 'Roads',
    drainage: 'Drainage',
    water: 'Water Supply',
    streetlights: 'Streetlights'
  };

  const [category, setCategory] = useState(categoryMap[initialCat.toLowerCase()] || 'Roads');
  const [customCategory, setCustomCategory] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [ward, setWard] = useState(currentUser?.ward || '');
  const [contact, setContact] = useState(currentUser?.phone || '');
  const [urgency, setUrgency] = useState('Medium');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsSuccess, setGpsSuccess] = useState(false);
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsError, setGpsError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [showDuplicates, setShowDuplicates] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState([]);
  const [aiFeatureEnabled, setAiFeatureEnabled] = useState(true);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [aiDecision, setAiDecision] = useState(null); // 'accepted' | 'rejected' | null
  const [aiError, setAiError] = useState('');
  const aiRequestSeqRef = useRef(0);
  const aiAbortRef = useRef(null);

  const categories = [
    { label: 'Garbage', icon: Trash2 },
    { label: 'Roads', icon: Truck },
    { label: 'Drainage', icon: Waves },
    { label: 'Water Supply', icon: Droplets },
    { label: 'Streetlights', icon: Lightbulb },
    { label: 'Other', icon: PlusCircle },
  ];

  useEffect(() => {
    handleGpsDetect();
    let mounted = true;
    apiClient.get('/ai/photo-status')
      .then((res) => {
        if (mounted && typeof res?.enabled === 'boolean') {
          setAiFeatureEnabled(res.enabled);
        }
      })
      .catch(() => {
        // Keep form operational if status check fails
      });
    return () => {
      mounted = false;
      aiAbortRef.current?.abort();
    };
  }, []);

  const reverseGeocode = async (lat, lng) => {
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {
        headers: {
          'User-Agent': 'FixMyCity-CivicPortal/1.0'
        }
      });
      if (!response.ok) throw new Error('Geocoding failed');
      const data = await response.json();
      
      const address = data.address;
      const parts = [];
      if (address.suburb || address.neighbourhood || address.residential) {
        parts.push(address.suburb || address.neighbourhood || address.residential);
      }
      if (address.city || address.town || address.village) {
        parts.push(address.city || address.town || address.village);
      }
      if (address.state) {
        parts.push(address.state);
      }
      
      return parts.length > 0 ? parts.join(', ') : '';
    } catch (err) {
      console.error('Reverse geocoding error:', err);
      return '';
    }
  };

  const handleGpsDetect = () => {
    setGpsError('');
    setGpsSuccess(false);

    if (!('geolocation' in navigator)) {
      setDetectingGps(false);
      setGpsCoords(null);
      setGpsError('Geolocation is not supported by your browser. Please enter your location manually.');
      return;
    }

    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setDetectingGps(false);
        setGpsCoords({ lat, lng });
        setGpsSuccess(true);
        setGpsError('');
        
        const placeName = await reverseGeocode(lat, lng);
        if (placeName) {
          setLocation(placeName);
        } else {
          setLocation('');
          setGpsError('Detected GPS but failed to find a named address. Please enter the location manually.');
        }
      },
      (err) => {
        setDetectingGps(false);
        setGpsSuccess(false);
        setGpsCoords(null);
        const code = err?.code;
        if (code === 1 || code === err?.PERMISSION_DENIED) {
          setGpsError('Location permission denied. Please enable location access in your browser or enter your location manually.');
        } else if (code === 2 || code === err?.POSITION_UNAVAILABLE) {
          setGpsError('Unable to detect your GPS location right now. Please check device location services or enter it manually.');
        } else if (code === 3 || code === err?.TIMEOUT) {
          setGpsError('GPS request timed out. Please try again or enter your location manually.');
        } else {
          setGpsError('Failed to retrieve GPS coordinates. Please enter your location manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleLocationChange = (val) => {
    setLocation(val);
    if (gpsCoords) {
      setGpsCoords(null);
      setGpsSuccess(false);
    }
  };

  const sendAiFeedback = async (logId, accepted, finalCategoryValue) => {
    if (!logId || !currentUser) return;
    try {
      await apiClient.post(`/ai/classify-photo/${logId}/feedback`, {
        accepted: Boolean(accepted),
        finalCategory: finalCategoryValue || null,
      });
    } catch {
      // Telemetry failure must never block form usage
    }
  };

  const handleApplyAiSuggestion = () => {
    if (!aiSuggestion || aiSuggestion.uncertain) return;
    const knownLabels = categories.map((c) => c.label);
    const matched = knownLabels.find(
      (lbl) => lbl.toLowerCase() === String(aiSuggestion.category || '').toLowerCase()
    );
    if (matched && matched !== 'Other') {
      setCategory(matched);
      setCustomCategory('');
    } else if (aiSuggestion.category && aiSuggestion.category.toLowerCase() !== 'other') {
      setCategory('Other');
      setCustomCategory(aiSuggestion.category);
    } else {
      setCategory('Other');
    }

    if (['Low', 'Medium', 'High'].includes(aiSuggestion.urgency)) {
      setUrgency(aiSuggestion.urgency);
    }
    if (aiSuggestion.description) {
      setDescription(aiSuggestion.description);
    }
    setAiDecision('accepted');
    sendAiFeedback(aiSuggestion.logId, true, aiSuggestion.category);
  };

  const handleRejectAiSuggestion = () => {
    if (!aiSuggestion) return;
    const resolvedCategory = category === 'Other' ? customCategory.trim() || 'Other' : category;
    setAiDecision('rejected');
    sendAiFeedback(aiSuggestion.logId, false, resolvedCategory);
  };

  const handleFileDrop = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const file = e.target.files && e.target.files[0];
    if (e.target && typeof e.target.value === 'string') {
      e.target.value = '';
    }
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const normalizedType = (file.type || '').toLowerCase();
    const hasAllowedExt = /\.(jpe?g|png|webp)$/i.test(file.name || '');
    if ((normalizedType && !allowedTypes.includes(normalizedType)) || (!normalizedType && !hasAllowedExt)) {
      setSubmitError('Only JPG, PNG, and WEBP images are allowed.');
      return;
    }

    aiAbortRef.current?.abort();
    const requestId = ++aiRequestSeqRef.current;

    setUploadedFile({
      name: file.name,
      size: `${(file.size / 1024).toFixed(1)} KB`,
      previewUrl: URL.createObjectURL(file),
      rawFile: file
    });
    setAiSuggestion(null);
    setAiDecision(null);
    setAiError('');

    if (!currentUser) {
      setAiAnalyzing(false);
      setAiError('Sign in to enable AI suggestions, or select issue details manually.');
      return;
    }

    if (!aiFeatureEnabled) {
      setAiAnalyzing(false);
      setAiError('AI photo analysis is currently unavailable. Please select issue details manually.');
      return;
    }

    const controller = new AbortController();
    aiAbortRef.current = controller;
    const timeoutTimer = window.setTimeout(() => controller.abort(), 25000);
    setAiAnalyzing(true);

    try {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await apiClient.post('/ai/classify-photo', fd, true, {
        signal: controller.signal,
      });
      if (requestId !== aiRequestSeqRef.current) return;

      if (res && res.enabled !== false && res.category) {
        setAiSuggestion(res);
      } else {
        setAiFeatureEnabled(false);
        setAiError('AI photo analysis is unavailable right now. Please enter issue details manually.');
      }
    } catch (err) {
      if (requestId !== aiRequestSeqRef.current) return;
      if (err?.status === 503) {
        setAiFeatureEnabled(false);
        setAiError('AI photo analysis is disabled on the server. Please enter issue details manually.');
      } else if (err?.status === 429) {
        setAiError('AI analysis rate limit reached (10 photos/min). Please enter issue details manually.');
      } else if (err?.isTimeout) {
        setAiError('AI analysis timed out. Please select category and enter issue details manually.');
      } else {
        setAiError(err?.message || 'Could not analyse photo with AI. Please enter issue details manually.');
      }
    } finally {
      window.clearTimeout(timeoutTimer);
      if (requestId === aiRequestSeqRef.current) {
        setAiAnalyzing(false);
      }
    }
  };

  const handleSubmit = async (e, masterId = null) => {
    if (e) e.preventDefault();
    const resolvedCategory = category === 'Other' ? customCategory.trim() : category;
    if (category === 'Other' && !resolvedCategory) {
      setSubmitError('Please specify your custom issue category.');
      return;
    }
    if (!description.trim()) {
      setSubmitError('Please provide an issue description.');
      return;
    }

    setSubmitError('');

    // If not already showing duplicates and not explicitly submitting with a masterId, check for duplicates
    if (!showDuplicates && !masterId) {
      setIsSubmitting(true);
      try {
        const matches = await checkDuplicates({
          category: resolvedCategory,
          description,
          latitude: gpsCoords ? gpsCoords.lat : null,
          longitude: gpsCoords ? gpsCoords.lng : null,
          ward
        });

        if (matches.length > 0) {
          setDuplicateMatches(matches);
          setShowDuplicates(true);
          setIsSubmitting(false);
          return;
        }
      } catch (err) {
        // Fallback to normal submission if duplicate check fails
        console.error('Duplicate check failed:', err);
      }
    }

    setIsSubmitting(true);
    try {
      if (aiSuggestion?.logId && !aiSuggestion.uncertain && aiDecision === null) {
        const acceptedImplicitly =
          resolvedCategory.toLowerCase() === String(aiSuggestion.category || '').toLowerCase();
        await sendAiFeedback(aiSuggestion.logId, acceptedImplicitly, resolvedCategory);
      }
      const created = await addComplaint({
        title: title || `${resolvedCategory} issue at ${location || ward}`,
        category: resolvedCategory,
        description,
        location: location || ward,
        latitude: gpsCoords ? gpsCoords.lat : null,
        longitude: gpsCoords ? gpsCoords.lng : null,
        ward,
        contact,
        urgency,
        masterId,
        file: uploadedFile?.rawFile || undefined
      });

      setIsSubmitting(false);
      navigate(`/track?id=${created.id}&new=true`);
    } catch (err) {
      setIsSubmitting(false);
      setSubmitError(err.message || 'Failed to submit complaint.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-2">
      <PageHeader
        title="Report a Civic Issue"
        subtitle="Provide accurate details for faster resolution and municipal dispatch"
        breadcrumb={[{ label: 'Citizen Dashboard', to: '/dashboard' }, { label: 'Report Issue' }]}
        rightContent={
          <Link
            to="/dashboard"
            className="btn-secondary min-h-[44px] w-fit"
          >
            <ArrowLeft className="w-4 h-4 text-navy-800" aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>
        }
      />

      {/* Single Large White Card */}
      <div className="portal-card p-6 sm:p-8">
        {submitError && (
          <div className="mb-6 p-3.5 bg-status-breachedBg border border-status-breachedBorder rounded-portal text-xs sm:text-sm text-status-breachedText flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Issue Category Toggle Chips */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="portal-label mb-0">
                1. Select Issue Category
              </label>
              <span className="text-xs text-status-pendingText bg-status-pendingBg border border-status-pendingBorder/50 px-2 py-0.5 rounded-[2px] font-bold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>+15 Reward Points</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {categories.map((cat) => {
                const Icon = cat.icon;
                const isSelected = category === cat.label;
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() => setCategory(cat.label)}
                    className={`flex flex-col sm:flex-row items-center justify-center gap-2 min-h-[44px] p-3 rounded-[12px] border text-xs sm:text-sm font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#3D312A] text-[#FAF6F0] border-[#3D312A]'
                        : 'bg-[#FAF6F0] text-[#4A3F35] border-[#D8CCB9] hover:bg-[#E9DFD1] hover:border-[#3D312A]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-[#FAF6F0]' : 'text-[#3D312A]'}`} aria-hidden="true" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {category === 'Other' && (
              <div className="mt-3">
                <label className="portal-label">Specify Custom Issue Category</label>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. Stray Animals, Park Maintenance, Noise Pollution"
                  className="portal-input text-sm"
                  required
                />
              </div>
            )}
          </div>

          {/* 2. Issue Title (optional quick summary) */}
          <div>
            <label className="portal-label">
              2. Brief Issue Summary
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Deep pothole right at Market Yard Gate 3"
              className="portal-input text-sm"
            />
          </div>

          {/* 3. Issue Description Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="portal-label mb-0">
                3. Detailed Issue Description
              </label>
              <span className="text-xs text-portal-textMuted">
                {description.length} / 500 characters
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the exact civic bottleneck, safety risk, visible duration, and any landmarks..."
              className="portal-textarea text-sm"
              required
            />
            {/* Quick description templates */}
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="text-xs text-portal-textMuted font-semibold">Templates:</span>
              <button
                type="button"
                onClick={() => setDescription("Severe pothole approx 2ft wide causing traffic hazard. Multiple vehicles skidded.")}
                className="text-xs text-navy-800 hover:underline bg-navy-50 border border-navy-200 px-2 py-0.5 rounded-[2px]"
              >
                Pothole Hazard
              </button>
              <button
                type="button"
                onClick={() => setDescription("Municipal waste container overflowing for over 48 hours. Strong odor and health hazard.")}
                className="text-xs text-navy-800 hover:underline bg-navy-50 border border-navy-200 px-2 py-0.5 rounded-[2px]"
              >
                Overflowing Garbage
              </button>
              <button
                type="button"
                onClick={() => setDescription("Streetlight completely dark on main pedestrian avenue. Safety risk at night.")}
                className="text-xs text-navy-800 hover:underline bg-navy-50 border border-navy-200 px-2 py-0.5 rounded-[2px]"
              >
                Dark Streetlights
              </button>
            </div>
          </div>

          {/* 4. Location and Contact Number (Side by Side) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="portal-label mb-0">
                  4. Location &amp; Landmark
                </label>
                <button
                  type="button"
                  onClick={handleGpsDetect}
                  disabled={detectingGps}
                  className="text-xs text-navy-800 hover:underline font-bold flex items-center gap-1"
                >
                  <Crosshair className={`w-3.5 h-3.5 ${detectingGps ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{detectingGps ? 'Locating...' : 'Detect GPS'}</span>
                </button>
              </div>
              <div className="relative">
                <MapPin className="w-4 h-4 text-portal-textMuted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => handleLocationChange(e.target.value)}
                  placeholder="Street name, landmark, or GPS"
                  className="portal-input pl-10 text-sm"
                  required
                />
              </div>
              {gpsSuccess && (
                <p className="text-xs text-status-resolvedText font-semibold mt-1.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    GPS location captured successfully
                  </span>
                </p>
              )}
              {gpsError && (
                <p role="alert" className="portal-error flex items-start gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{gpsError}</span>
                </p>
              )}
            </div>

            <div>
              <label className="portal-label">
                5. Citizen Contact Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-portal-textMuted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="tel"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="+91 98220..."
                  className="portal-input pl-10 text-sm"
                  required
                />
              </div>
              <p className="portal-helper">
                For field officer inspection updates via SMS
              </p>
            </div>
          </div>

          {/* Live OpenStreetMap GPS Preview */}
          {gpsCoords && (
            <div className="rounded-card border border-portal-borderStrong overflow-hidden bg-portal-surfaceMuted">
              <div className="px-3.5 py-2 bg-portal-surfaceMuted border-b border-portal-border flex items-center justify-between text-xs">
                <span className="font-semibold text-portal-text flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-status-resolvedText" aria-hidden="true" />
                  <span>Detected Location Map Preview</span>
                </span>
              </div>
              <div className="h-56 w-full">
                <MapContainer
                  center={[gpsCoords.lat, gpsCoords.lng]}
                  zoom={16}
                  scrollWheelZoom={false}
                  className="h-full w-full z-0"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <Marker position={[gpsCoords.lat, gpsCoords.lng]}>
                    <Popup>
                      Detected GPS Location<br />
                      {location}
                    </Popup>
                  </Marker>
                  <RecenterMap lat={gpsCoords.lat} lng={gpsCoords.lng} />
                </MapContainer>
              </div>
            </div>
          )}

          {/* Ward and Urgency selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="portal-label">
                {portalContent?.orgSettings?.areaLabel || 'Ward'} Jurisdiction
              </label>
              {orgWards.length > 0 ? (
                <select
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="portal-select text-sm"
                  required
                >
                  <option value="">Select {portalContent?.orgSettings?.areaLabel || 'Ward'}</option>
                  {orgWards.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  placeholder={`Enter ${portalContent?.orgSettings?.areaLabel || 'Ward'}`}
                  className="portal-input text-sm"
                  required
                />
              )}
            </div>

            <div>
              <label className="portal-label">
                Priority Urgency
              </label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value)}
                className="portal-select text-sm"
              >
                <option value="Low">Low — Routine maintenance (72h SLA)</option>
                <option value="Medium">Medium — Standard grievance (48h SLA)</option>
                <option value="High">High — Hazardous / Active impediment (24h SLA)</option>
                <option value="Critical">Critical — Immediate safety risk (12h SLA)</option>
              </select>
            </div>
          </div>

          {/* 5. Upload Evidence Dashed Drop-zone */}
          <div>
            <label className="portal-label">
              6. Upload Photo / Video Evidence
            </label>

            {uploadedFile ? (
              <div className="p-4 rounded-card border border-portal-border bg-portal-surfaceMuted flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-portal bg-white border border-portal-border overflow-hidden flex items-center justify-center">
                    <img src={uploadedFile.previewUrl} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-portal-text">{uploadedFile.name}</p>
                    <p className="text-xs text-portal-textMuted">{uploadedFile.size} • Attached</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    aiAbortRef.current?.abort();
                    aiRequestSeqRef.current += 1;
                    setUploadedFile(null);
                    setAiAnalyzing(false);
                    setAiSuggestion(null);
                    setAiDecision(null);
                    setAiError('');
                  }}
                  className="p-2 text-portal-textMuted hover:text-status-breachedText rounded-portal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="border-2 border-dashed border-portal-borderStrong hover:border-navy-800 rounded-card p-7 flex flex-col items-center justify-center cursor-pointer transition-colors bg-portal-surfaceMuted/60 hover:bg-navy-50/40">
                <div className="w-11 h-11 rounded-portal bg-white border border-portal-border flex items-center justify-center text-navy-800">
                  <UploadCloud className="w-6 h-6 text-navy-800" aria-hidden="true" />
                </div>
                <p className="text-xs sm:text-sm font-bold text-portal-text mt-3">
                  Click to upload or drag &amp; drop photo proof
                </p>
                <p className="text-xs text-portal-textMuted mt-1">
                  Supports JPG, PNG, WEBP up to 5MB (EXIF metadata automatically removed).
                </p>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={handleFileDrop}
                  className="hidden"
                />
              </label>
            )}
            <p className="text-xs text-portal-textMuted mt-1.5">
              Photo AI analysis ke liye bheji jaati hai.
            </p>

            {aiAnalyzing && (
              <div
                className="mt-3 p-4 rounded-card border border-portal-border bg-portal-surfaceMuted animate-pulse space-y-2.5"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-navy-800">
                  <Sparkles className="w-4 h-4 text-navy-700" aria-hidden="true" />
                  <span>AI analysing…</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="h-6 w-28 rounded-full bg-gray-200" />
                  <div className="h-6 w-24 rounded-full bg-gray-200" />
                </div>
                <div className="h-3.5 w-3/4 rounded bg-gray-200" />
              </div>
            )}

            {!aiAnalyzing && aiError && (
              <div
                className="mt-3 p-3.5 rounded-card border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-start gap-2"
                role="status"
              >
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{aiError}</span>
              </div>
            )}

            {!aiAnalyzing && aiSuggestion && (
              <div className="mt-3 p-4 rounded-card border border-navy-200 bg-navy-50/70 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-900">
                    <Sparkles className="w-3.5 h-3.5 text-navy-700" aria-hidden="true" />
                    AI suggestion
                  </span>
                  {aiDecision === 'accepted' && (
                    <span className="text-xs font-semibold text-emerald-700">Applied (editable below)</span>
                  )}
                  {aiDecision === 'rejected' && (
                    <span className="text-xs font-semibold text-portal-textMuted">Dismissed</span>
                  )}
                </div>

                {aiSuggestion.confidence < 0.7 || aiSuggestion.uncertain ? (
                  <p className="text-xs sm:text-sm font-semibold text-amber-800">
                    Not sure, please select
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-white border border-navy-200 text-navy-900">
                        {aiSuggestion.category} ({Math.round(Number(aiSuggestion.confidence || 0) * 100)}%)
                      </span>
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-white border border-amber-200 text-amber-900">
                        Urgency: {aiSuggestion.urgency}
                      </span>
                    </div>

                    {aiSuggestion.description && (
                      <p className="text-xs sm:text-sm text-portal-text">
                        {aiSuggestion.description}
                      </p>
                    )}

                    {aiSuggestion.reason && (
                      <p className="text-xs text-portal-textMuted">
                        {aiSuggestion.reason}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleApplyAiSuggestion}
                        className="px-3 py-1.5 rounded-portal text-xs font-bold bg-navy-800 text-white hover:bg-navy-900 transition-colors"
                      >
                        {aiDecision === 'accepted' ? 'Applied to form' : 'Accept & fill'}
                      </button>
                      <button
                        type="button"
                        onClick={handleRejectAiSuggestion}
                        className="px-3 py-1.5 rounded-portal text-xs font-bold bg-white border border-portal-border text-portal-text hover:bg-gray-50 transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Citizen Charter Service Guarantee Notice */}
          <div className="p-3.5 bg-navy-50 rounded-portal border border-navy-200 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-navy-800 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-navy-900 leading-relaxed">
              <span className="font-bold">Civic Service Guarantee: </span>
              Your report will be automatically triaged to your ward's Junior Engineer within 2 hours and monitored against statutory SLA turnaround deadlines.
            </div>
          </div>

          {/* Duplicate Detection Warning */}
          {showDuplicates && (
            <div className="p-5 bg-amber-50 rounded-card border border-amber-200 space-y-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-amber-900">Similar Issues Already Reported</h3>
                  <p className="text-xs text-amber-800 mt-1">
                    We found {duplicateMatches.length} similar issues nearby. Supporting an existing report helps authorities prioritize it and reduces duplicate workload.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {duplicateMatches.map((match) => (
                  <div key={match.id} className="bg-white p-3 rounded-portal border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 bg-navy-100 text-navy-800 rounded-[2px]">{match.id}</span>
                        <span className="text-xs font-bold text-navy-900">{match.title}</span>
                      </div>
                      <p className="text-[11px] text-portal-textMuted line-clamp-1">{match.description}</p>
                      <div className="flex items-center gap-3 text-[10px] text-portal-textMuted">
                        <span>Status: <span className="font-bold text-navy-800">{match.status}</span></span>
                        <span>Support Count: <span className="font-bold text-navy-800">{match.upvotes}</span></span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSubmit(null, match.id)}
                      disabled={isSubmitting}
                      className="btn-primary min-h-[32px] px-3 text-[11px] w-full sm:w-auto bg-amber-600 hover:bg-amber-700 border-amber-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Support This Issue</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-amber-200 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowDuplicates(false)}
                  className="text-xs text-amber-800 font-bold hover:underline"
                >
                  None of these match, submit as new issue
                </button>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting || showDuplicates}
              className="btn-primary w-full min-h-[48px] text-sm sm:text-base"
            >
              {isSubmitting ? (
                <span>Generating Ticket &amp; Dispatching...</span>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  <span>Submit Civic Complaint</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
