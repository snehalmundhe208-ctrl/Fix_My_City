import React from 'react';
import { Users, ShieldCheck, MapPin, Award, CheckCircle } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';

export const AdminCitizensPage = () => {
  const { complaints } = useCivic();

  // Extract unique citizens who reported complaints
  const citizensMap = new Map();
  citizensMap.set("amit.sharma@example.com", {
    name: "Amit Sharma",
    email: "amit.sharma@example.com",
    phone: "+91 98220 12345",
    ward: "Ward 12",
    tickets: 0,
    points: 120,
    status: "Active Citizen"
  });

  complaints.forEach(c => {
    if (c.citizenEmail) {
      const existing = citizensMap.get(c.citizenEmail) || {
        name: c.citizenName || "Citizen",
        email: c.citizenEmail,
        phone: c.contact || "+91 98220 00000",
        ward: c.ward || "Ward 12",
        tickets: 0,
        points: 75,
        status: "Active Citizen"
      };
      existing.tickets += 1;
      citizensMap.set(c.citizenEmail, existing);
    }
  });

  const citizens = Array.from(citizensMap.values());

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Registered Citizens Directory</h2>
          <p className="text-xs text-gray-500 mt-0.5">Verified civic contributors participating in municipal redressal</p>
        </div>
        <span className="text-xs font-bold px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
          {citizens.length} Registered
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        <table className="w-full text-left text-sm text-gray-600">
          <thead className="bg-gray-50 text-xs text-gray-700 uppercase tracking-wider font-semibold border-b border-gray-100">
            <tr>
              <th className="py-3.5 px-5">Citizen</th>
              <th className="py-3.5 px-5">Ward</th>
              <th className="py-3.5 px-5">Contact</th>
              <th className="py-3.5 px-5">Tickets Logged</th>
              <th className="py-3.5 px-5">Reward Points</th>
              <th className="py-3.5 px-5 text-right">Verification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 font-medium">
            {citizens.map((cit) => (
              <tr key={cit.email} className="hover:bg-gray-50/60 transition-colors">
                <td className="py-4 px-5">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-navy-800 text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                      {cit.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900">{cit.name}</p>
                      <p className="text-xs text-gray-500">{cit.email}</p>
                    </div>
                  </div>
                </td>
                <td className="py-4 px-5">{cit.ward}</td>
                <td className="py-4 px-5 font-mono text-xs">{cit.phone}</td>
                <td className="py-4 px-5 font-bold text-navy-900">{cit.tickets} Tickets</td>
                <td className="py-4 px-5">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    {cit.points} pts
                  </span>
                </td>
                <td className="py-4 px-5 text-right">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                    <CheckCircle className="w-3.5 h-3.5" />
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
