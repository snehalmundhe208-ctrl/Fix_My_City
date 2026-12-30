import React, { useState } from 'react';
import { Phone, MapPin, Briefcase, Plus, Trash2, X, AlertCircle } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { PageHeader } from '../../components/common/PageHeader';

export const AdminOfficersPage = () => {
  const { officers, addOfficer, removeOfficer, portalContent } = useCivic();
  const orgWards = portalContent?.orgSettings?.wards || [];

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Roads');
  const [ward, setWard] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');

  const handleAddOfficer = async (e) => {
    e.preventDefault();
    if (!name.trim() || !department.trim() || !ward.trim()) {
      setError('Name, department, and ward are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await addOfficer({
        name: name.trim(),
        department: department.trim(),
        ward: ward.trim(),
        phone: phone.trim(),
      });
      setName('');
      setPhone('');
      setIsAddOpen(false);
    } catch (err) {
      setError(err.message || 'Failed to add officer.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveOfficer = async (off) => {
    if (!window.confirm(`Remove ${off.name} from the officer roster? Any assigned tickets will become unassigned.`)) {
      return;
    }
    setDeletingId(off.id);
    setError('');
    try {
      await removeOfficer(off.id);
    } catch (err) {
      setError(err.message || 'Failed to remove officer.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ward Field Engineers & Caseloads"
        subtitle="Add, manage, or remove municipal field officers across wards"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Officers' }]}
        rightContent={
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold px-3 py-1.5 bg-[#E9DFD1] text-[#3D312A] border border-[#D8CCB9] rounded-full">
              {officers.length} Active Officers
            </span>
            <button
              type="button"
              onClick={() => {
                setError('');
                setIsAddOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#3D312A] hover:bg-[#4A3F35] text-[#FAF6F0] px-4 py-2 text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Officer</span>
            </button>
          </div>
        }
      />

      {error && (
        <div className="p-3.5 rounded-[12px] bg-[#F3E2DF] border border-[#C79B95] text-xs text-[#7D342C] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {officers.map((off) => (
          <div key={off.id} className="bg-[#FAF6F0] rounded-[20px] border border-[#D8CCB9] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-12 h-12 rounded-[14px] bg-[#3D312A] text-[#FAF6F0] flex items-center justify-center font-bold text-base">
                {off.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
              </div>
              <span className="text-xs font-bold px-3 py-1 bg-[#E9DFD1] text-[#3D312A] rounded-full border border-[#D8CCB9]">
                {off.activeCases} Active Cases
              </span>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#2B211B]">{off.name}</h3>
              <p className="text-xs text-[#6B5D52] flex items-center gap-1.5 mt-0.5">
                <Briefcase className="w-3.5 h-3.5 text-[#6B5D52]" />
                <span>{off.department}</span>
              </p>
            </div>

            <div className="pt-3 border-t border-[#D8CCB9] space-y-2 text-xs text-[#4A3F35]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[#6B5D52]">
                  <MapPin className="w-3.5 h-3.5" />
                  Ward:
                </span>
                <span className="font-semibold text-[#2B211B]">{off.ward}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[#6B5D52]">
                  <Phone className="w-3.5 h-3.5" />
                  Phone:
                </span>
                <span className="font-mono font-medium text-[#2B211B]">{off.phone || 'Not provided'}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#D8CCB9]/60 flex justify-end">
              <button
                type="button"
                disabled={deletingId === off.id}
                onClick={() => handleRemoveOfficer(off)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F3E2DF] hover:bg-[#E7C9C4] text-[#7D342C] border border-[#C79B95] px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingId === off.id ? 'Removing...' : 'Remove Officer'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF6F0] rounded-[20px] max-w-md w-full p-6 shadow-2xl border border-[#D8CCB9]">
            <div className="flex items-center justify-between pb-4 border-b border-[#D8CCB9]">
              <div>
                <h3 className="text-lg font-bold text-[#2B211B]">Add New Field Officer</h3>
                <p className="text-xs text-[#6B5D52]">Register a municipal engineer to the ward roster</p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1.5 rounded-full text-[#6B5D52] hover:text-[#2B211B] hover:bg-[#E9DFD1]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddOfficer} className="mt-5 space-y-4">
              <div>
                <label className="portal-label">Officer Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rajesh Verma"
                  className="portal-input text-sm"
                  required
                />
              </div>

              <div>
                <label className="portal-label">Department</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="portal-select text-sm"
                >
                  <option value="Roads">Roads</option>
                  <option value="Garbage">Garbage</option>
                  <option value="Drainage">Drainage</option>
                  <option value="Water Supply">Water Supply</option>
                  <option value="Streetlights">Streetlights</option>
                  <option value="General Civic">General Civic</option>
                </select>
              </div>

              <div>
                <label className="portal-label">Assigned {portalContent?.orgSettings?.areaLabel || 'Ward'}</label>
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
                <label className="portal-label">Contact Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98220 12345"
                  className="portal-input text-sm"
                />
              </div>

              <div className="pt-3 border-t border-[#D8CCB9] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-full border border-[#D8CCB9] bg-[#FAF6F0] text-xs font-semibold text-[#3D312A] hover:bg-[#E9DFD1]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-full bg-[#3D312A] hover:bg-[#4A3F35] text-xs font-semibold text-[#FAF6F0] transition-colors disabled:opacity-50"
                >
                  {saving ? 'Adding...' : 'Add Officer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
