import React, { useEffect, useState } from 'react';
import { Save, Sliders, CheckCircle2, AlertCircle, Plus, Trash2 } from 'lucide-react';
import { escalationApi } from '../../api/escalation';
import { apiClient } from '../../api/client';
import { PageHeader } from '../../components/common/PageHeader';

export const AdminEscalationSettingsPage = () => {
  const [levels, setLevels] = useState([]);
  const [slas, setSlas] = useState([]);
  const [config, setConfig] = useState({});
  const [redressalOptions, setRedressalOptions] = useState([]);
  const [orgSettings, setOrgSettings] = useState({
    helpline: '',
    email: '',
    areaLabel: 'Ward',
    wardsText: '',
    mapLat: '',
    mapLng: '',
    mapZoom: '11',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [lv, sl, cf, ro, orgRes] = await Promise.all([
        escalationApi.getLevels(),
        escalationApi.getSla(),
        escalationApi.getConfig(),
        escalationApi.getExternalRedressalOptions(),
        apiClient.get('/org/current').catch(() => null),
      ]);
      setLevels(lv || []);
      setSlas(sl || []);
      setConfig(cf || {});
      setRedressalOptions(ro || []);
      if (orgRes?.settings) {
        const s = orgRes.settings;
        setOrgSettings({
          helpline: s.helpline || '',
          email: s.email || '',
          areaLabel: s.area_label || 'Ward',
          wardsText: Array.isArray(s.wards) ? s.wards.join(', ') : '',
          mapLat: s.map_center?.lat != null ? String(s.map_center.lat) : '',
          mapLng: s.map_center?.lng != null ? String(s.map_center.lng) : '',
          mapZoom: s.map_center?.zoom != null ? String(s.map_center.zoom) : '11',
        });
      }
    } catch (err) {
      setError(err.message || 'Failed to load escalation settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveLevels = async () => {
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const payload = levels.map((l) => ({
        level_no: Number(l.levelNo),
        designation: l.designation,
        department: l.department || null,
        is_final: Boolean(l.isFinal),
      }));
      await escalationApi.updateLevels(payload);
      setMessage('Escalation levels saved.');
    } catch (err) {
      setError(err.message || 'Failed to save levels.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSla = async () => {
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const payload = slas.map((s) => ({
        category: s.category,
        level_no: Number(s.levelNo),
        deadline_hours: Number(s.deadlineHours),
      }));
      await escalationApi.updateSla(payload);
      setMessage('SLA deadlines saved.');
    } catch (err) {
      setError(err.message || 'Failed to save SLA deadlines.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfigKey = async (key) => {
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await escalationApi.updateConfig({
        key,
        value: String(config[key]?.value ?? ''),
      });
      setMessage(`Updated "${key}" setting.`);
    } catch (err) {
      setError(err.message || `Failed to update ${key}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRedressalOptions = async () => {
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const saved = await escalationApi.updateExternalRedressalOptions(
        redressalOptions.map((opt) => ({
          title: opt.title,
          description: opt.description || '',
          url: opt.url,
          jurisdiction: opt.jurisdiction || '',
        }))
      );
      setRedressalOptions(saved || []);
      setMessage('External redressal options saved.');
    } catch (err) {
      setError(err.message || 'Failed to save external redressal options.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Levels & SLA Settings"
        subtitle="SuperAdmin configuration for escalation hierarchy, category SLA hours, and demo minute overrides"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Levels & SLA Settings' }]}
      />

      {message && (
        <div className="p-3.5 rounded-[12px] bg-[#E6ECE4] border border-[#9BB29E] text-xs text-[#3A543E] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-[12px] bg-[#F3E2DF] border border-[#C79B95] text-xs text-[#7D342C] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="portal-card p-8 text-center text-xs text-[#6B5D52]">Loading configuration from database...</div>
      ) : (
        <>
          {/* Escalation Levels */}
          <div className="portal-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D8CCB9] pb-3">
              <h2 className="text-base font-bold text-[#2B211B] flex items-center gap-2">
                <Sliders className="w-4 h-4" />
                <span>Escalation Levels</span>
              </h2>
              <button type="button" disabled={saving} onClick={handleSaveLevels} className="btn-primary text-xs">
                <Save className="w-3.5 h-3.5" />
                <span>Save Levels</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {levels.map((lvl, idx) => (
                <div key={lvl.id || idx} className="p-4 rounded-[14px] bg-[#F3ECE2] border border-[#D8CCB9] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#2B211B]">Level {lvl.levelNo}</span>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#4A3F35]">
                      <input
                        type="checkbox"
                        checked={Boolean(lvl.isFinal)}
                        onChange={(e) => {
                          const next = [...levels];
                          next[idx] = { ...lvl, isFinal: e.target.checked };
                          setLevels(next);
                        }}
                      />
                      <span>Final Level (Escalated Outside after miss)</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={lvl.designation}
                    onChange={(e) => {
                      const next = [...levels];
                      next[idx] = { ...lvl, designation: e.target.value };
                      setLevels(next);
                    }}
                    className="portal-input text-sm"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Runtime Config */}
          <div className="portal-card p-6 space-y-4">
            <h2 className="text-base font-bold text-[#2B211B] border-b border-[#D8CCB9] pb-3">
              Engine &amp; Appeal Configuration
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(config).map(([key, item]) => (
                <div key={key} className="p-4 rounded-[14px] bg-[#F3ECE2] border border-[#D8CCB9] space-y-2">
                  <label className="block text-xs font-bold text-[#2B211B]">{key}</label>
                  <p className="text-[11px] text-[#6B5D52]">{item.description}</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={item.value}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], value: e.target.value },
                        }))
                      }
                      className="portal-input text-xs flex-1"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveConfigKey(key)}
                      className="btn-primary text-xs shrink-0"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SLA Deadlines */}
          <div className="portal-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D8CCB9] pb-3">
              <h2 className="text-base font-bold text-[#2B211B]">Category SLA Deadlines (Hours)</h2>
              <button type="button" disabled={saving} onClick={handleSaveSla} className="btn-primary text-xs">
                <Save className="w-3.5 h-3.5" />
                <span>Save SLA Table</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {slas.map((row, idx) => (
                <div key={`${row.category}-${row.levelNo}`} className="p-3 rounded-[12px] bg-[#F3ECE2] border border-[#D8CCB9] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#2B211B]">{row.category}</p>
                    <p className="text-[11px] text-[#6B5D52]">Level {row.levelNo}</p>
                  </div>
                  <input
                    type="number"
                    min="0.1"
                    step="0.5"
                    value={row.deadlineHours}
                    onChange={(e) => {
                      const next = [...slas];
                      next[idx] = { ...row, deadlineHours: e.target.value };
                      setSlas(next);
                    }}
                    className="w-20 rounded-[8px] border border-[#C5B69F] bg-[#FAF6F0] px-2 py-1 text-xs font-semibold text-right"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* External Redressal Options */}
          <div className="portal-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8CCB9] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#2B211B]">External Redressal Options (Appeal Pack)</h2>
                <p className="text-xs text-[#6B5D52]">
                  Portals shown in the &ldquo;Where to Appeal Next&rdquo; section of citizen Appeal Pack PDFs.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRedressalOptions((prev) => [
                      ...prev,
                      { title: '', jurisdiction: '', url: '', description: '' },
                    ])
                  }
                  className="btn-secondary text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Portal</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveRedressalOptions}
                  className="btn-primary text-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Redressal Options</span>
                </button>
              </div>
            </div>

            {redressalOptions.length === 0 ? (
              <p className="text-xs text-[#6B5D52] italic">
                No external redressal portals configured yet. Click &ldquo;Add Portal&rdquo; to add verified portals.
              </p>
            ) : (
              <div className="space-y-3">
                {redressalOptions.map((opt, idx) => (
                  <div key={idx} className="p-4 rounded-[14px] bg-[#F3ECE2] border border-[#D8CCB9] grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Title *</label>
                      <input
                        type="text"
                        value={opt.title}
                        onChange={(e) => {
                          const next = [...redressalOptions];
                          next[idx] = { ...opt, title: e.target.value };
                          setRedressalOptions(next);
                        }}
                        placeholder="e.g. State Lokayukta"
                        className="portal-input text-xs"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Jurisdiction</label>
                      <input
                        type="text"
                        value={opt.jurisdiction || ''}
                        onChange={(e) => {
                          const next = [...redressalOptions];
                          next[idx] = { ...opt, jurisdiction: e.target.value };
                          setRedressalOptions(next);
                        }}
                        placeholder="e.g. State / National"
                        className="portal-input text-xs"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Official URL *</label>
                      <input
                        type="text"
                        value={opt.url}
                        onChange={(e) => {
                          const next = [...redressalOptions];
                          next[idx] = { ...opt, url: e.target.value };
                          setRedressalOptions(next);
                        }}
                        placeholder="https://..."
                        className="portal-input text-xs"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Description</label>
                      <input
                        type="text"
                        value={opt.description || ''}
                        onChange={(e) => {
                          const next = [...redressalOptions];
                          next[idx] = { ...opt, description: e.target.value };
                          setRedressalOptions(next);
                        }}
                        placeholder="When to use this portal"
                        className="portal-input text-xs"
                      />
                    </div>
                    <div className="md:col-span-1 flex md:justify-end pt-5">
                      <button
                        type="button"
                        onClick={() => setRedressalOptions((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-2 rounded-lg text-red-700 hover:bg-red-100"
                        aria-label="Remove portal"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Organization Contact, Wards & Map Settings */}
          <div className="bg-[#FAF6F0] rounded-[20px] border border-[#D8CCB9] p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-[#2B211B]">Organization Settings (Helpline, Wards &amp; Map Center)</h2>
                <p className="text-xs text-[#6B5D52]">Controls public helpline, contact email, ward dropdowns, and admin map center.</p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  setMessage('');
                  setError('');
                  try {
                    const wards = orgSettings.wardsText
                      .split(',')
                      .map((w) => w.trim())
                      .filter(Boolean);
                    const latNum = parseFloat(orgSettings.mapLat);
                    const lngNum = parseFloat(orgSettings.mapLng);
                    const zoomNum = parseInt(orgSettings.mapZoom, 10) || 11;
                    await apiClient.put('/org/settings', {
                      settings: {
                        helpline: orgSettings.helpline.trim(),
                        email: orgSettings.email.trim(),
                        area_label: orgSettings.areaLabel.trim() || 'Ward',
                        wards,
                        map_center:
                          !Number.isNaN(latNum) && !Number.isNaN(lngNum)
                            ? { lat: latNum, lng: lngNum, zoom: zoomNum }
                            : null,
                      },
                    });
                    setMessage('Organization settings saved.');
                  } catch (err) {
                    setError(err.message || 'Failed to save organization settings.');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3D312A] text-[#FAF6F0] text-xs font-semibold hover:bg-[#2B211B] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                Save Org Settings
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">24x7 Helpline</label>
                <input
                  type="text"
                  value={orgSettings.helpline}
                  onChange={(e) => setOrgSettings((p) => ({ ...p, helpline: e.target.value }))}
                  placeholder="e.g. 1800-120-2255"
                  className="portal-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Support Email</label>
                <input
                  type="email"
                  value={orgSettings.email}
                  onChange={(e) => setOrgSettings((p) => ({ ...p, email: e.target.value }))}
                  placeholder="support@example.org"
                  className="portal-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Area Label</label>
                <input
                  type="text"
                  value={orgSettings.areaLabel}
                  onChange={(e) => setOrgSettings((p) => ({ ...p, areaLabel: e.target.value }))}
                  placeholder="Ward / Zone / Wing"
                  className="portal-input text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Wards / Areas (comma-separated)</label>
                <input
                  type="text"
                  value={orgSettings.wardsText}
                  onChange={(e) => setOrgSettings((p) => ({ ...p, wardsText: e.target.value }))}
                  placeholder="Ward 1, Ward 2, Ward 3"
                  className="portal-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Map Center Latitude</label>
                <input
                  type="text"
                  value={orgSettings.mapLat}
                  onChange={(e) => setOrgSettings((p) => ({ ...p, mapLat: e.target.value }))}
                  placeholder="e.g. 19.0760"
                  className="portal-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Map Center Longitude</label>
                <input
                  type="text"
                  value={orgSettings.mapLng}
                  onChange={(e) => setOrgSettings((p) => ({ ...p, mapLng: e.target.value }))}
                  placeholder="e.g. 72.8777"
                  className="portal-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B5D52] mb-1">Default Map Zoom</label>
                <input
                  type="number"
                  value={orgSettings.mapZoom}
                  onChange={(e) => setOrgSettings((p) => ({ ...p, mapZoom: e.target.value }))}
                  className="portal-input text-xs"
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
