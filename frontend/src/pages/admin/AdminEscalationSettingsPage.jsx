import React, { useEffect, useState } from 'react';
import { Save, Sliders, CheckCircle2, AlertCircle } from 'lucide-react';
import { escalationApi } from '../../api/escalation';
import { PageHeader } from '../../components/common/PageHeader';

export const AdminEscalationSettingsPage = () => {
  const [levels, setLevels] = useState([]);
  const [slas, setSlas] = useState([]);
  const [config, setConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [lv, sl, cf] = await Promise.all([
        escalationApi.getLevels(),
        escalationApi.getSla(),
        escalationApi.getConfig(),
      ]);
      setLevels(lv || []);
      setSlas(sl || []);
      setConfig(cf || {});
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
        </>
      )}
    </div>
  );
};
