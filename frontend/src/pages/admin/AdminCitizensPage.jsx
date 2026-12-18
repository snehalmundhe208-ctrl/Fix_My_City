import React from 'react';
import { Users, ShieldCheck, MapPin, Award, CheckCircle } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { PageHeader } from '../../components/common/PageHeader';

export const AdminCitizensPage = () => {
  const { complaints } = useCivic();

  // Extract unique citizens from database-backed complaints (visible to Admin via ComplaintResponse)
  const citizensMap = new Map();

  complaints.forEach(c => {
    if (c.citizenEmail) {
      const existing = citizensMap.get(c.citizenEmail) || {
        name: c.citizenName || "Citizen",
        email: c.citizenEmail,
        phone: c.contact || "Not provided",
        ward: c.ward || "N/A",
        tickets: 0,
        status: "Active Citizen"
      };
      existing.tickets += 1;
      citizensMap.set(c.citizenEmail, existing);
    }
  });

  const citizens = Array.from(citizensMap.values());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Registered Citizens Directory"
        subtitle="Verified civic contributors participating in municipal redressal"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Citizens' }]}
        rightContent={
          <span className="text-xs font-bold px-3 py-1.5 bg-navy-50 text-navy-800 border border-navy-200 rounded-[2px]">
            {citizens.length} Registered
          </span>
        }
      />

      <div className="portal-card overflow-x-auto">
        <table className="w-full text-left text-sm text-portal-textSecondary border-collapse">
          <thead className="bg-portal-surfaceMuted text-xs text-navy-800 uppercase tracking-wider font-bold border-b border-portal-border">
            <tr>
              <th className="py-3 px-4">Citizen</th>
              <th className="py-3 px-4">Ward</th>
              <th className="py-3 px-4">Contact</th>
              <th className="py-3 px-4">Tickets Logged</th>
              <th className="py-3 px-4">Reward Points</th>
              <th className="py-3 px-4 text-right">Verification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-portal-border font-medium">
            {citizens.map((cit) => (
              <tr key={cit.email} className="hover:bg-portal-surfaceMuted/40 transition-colors">
                <td className="py-3 px-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-[2px] bg-navy-800 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      {cit.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </div>
                    <div>
                      <p className="font-bold text-portal-text">{cit.name}</p>
                      <p className="text-xs text-portal-textMuted">{cit.email}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4">{cit.ward}</td>
                <td className="py-3 px-4 font-mono text-xs">{cit.phone}</td>
                <td className="py-3 px-4 font-bold text-navy-800">{cit.tickets} Tickets</td>
                <td className="py-3 px-4">
                  <span className="status-pending">
                    {cit.tickets * 15} pts earned
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="status-resolved">
                    <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Verified
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
