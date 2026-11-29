import React from 'react';
import { Users, Phone, MapPin, Briefcase, UserCheck } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';

export const AdminOfficersPage = () => {
  const { officers } = useCivic();

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Ward Field Engineers & Caseloads</h2>
          <p className="text-xs text-gray-500 mt-0.5">Assigned municipal engineers across Wards 1 to 14</p>
        </div>
        <span className="text-xs font-bold px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
          {officers.length} Active Officers
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {officers.map((off) => (
          <div key={off.id} className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-12 h-12 rounded-xl bg-navy-800 text-white flex items-center justify-center font-bold text-base shadow-2xs">
                {off.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </div>
              <span className="text-xs font-bold px-2.5 py-1 bg-navy-50 text-navy-800 rounded-lg border border-navy-100">
                {off.activeCases} Active Cases
              </span>
            </div>

            <div>
              <h3 className="text-base font-bold text-gray-900">{off.name}</h3>
              <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-0.5">
                <Briefcase className="w-3.5 h-3.5 text-gray-400" />
                <span>{off.department}</span>
              </p>
            </div>

            <div className="pt-3 border-t border-gray-100 space-y-2 text-xs text-gray-600">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-gray-500">
                  <MapPin className="w-3.5 h-3.5 text-gray-400" />
                  Ward:
                </span>
                <span className="font-semibold text-gray-900">{off.ward}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-gray-500">
                  <Phone className="w-3.5 h-3.5 text-gray-400" />
                  Phone:
                </span>
                <span className="font-mono font-medium text-gray-900">{off.phone}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
