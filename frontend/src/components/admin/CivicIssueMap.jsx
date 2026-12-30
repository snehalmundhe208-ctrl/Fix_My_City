import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useCivic } from '../../context/CivicContext';
import { Filter, MapPin, Info, ExternalLink, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

const MapResizer = ({ bounds }) => {
  const map = useMap();
  useEffect(() => {
    if (bounds && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [20, 20] });
    }
  }, [bounds, map]);
  return null;
};

export const CivicIssueMap = () => {
  const { complaints, refreshComplaints, portalContent } = useCivic();
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    const interval = setInterval(refreshComplaints, 30000);
    return () => clearInterval(interval);
  }, [refreshComplaints]);

  const getMarkerColor = (c) => {
    if (['Resolved', 'Closed'].includes(c.status)) return '#22c55e'; // Green
    if (['High', 'Critical'].includes(c.urgency)) return '#ef4444'; // Red
    if (['Assigned', 'In Progress'].includes(c.status)) return '#f97316'; // Orange
    if (c.urgency === 'Low') return '#22c55e'; // Green
    return '#ef4444'; // Red
  };

  const filteredComplaints = useMemo(() => {
    return complaints.filter(c => {
      const matchStatus = statusFilter === 'all' || c.status === statusFilter;
      const matchCategory = categoryFilter === 'all' || c.category === categoryFilter;
      return matchStatus && matchCategory;
    });
  }, [complaints, statusFilter, categoryFilter]);

  const mapComplaints = useMemo(() => {
    return filteredComplaints.filter(c => c.latitude && c.longitude);
  }, [filteredComplaints]);

  const noCoordsCount = useMemo(() => {
    return filteredComplaints.filter(c => !c.latitude || !c.longitude).length;
  }, [filteredComplaints]);

  const bounds = useMemo(() => {
    if (mapComplaints.length === 0) return null;
    return L.latLngBounds(mapComplaints.map(c => [c.latitude, c.longitude]));
  }, [mapComplaints]);

  const categories = ['Garbage', 'Roads', 'Drainage', 'Water Supply', 'Streetlights'];
  const statuses = ['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Closed'];

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden flex flex-col h-[600px]">
      {/* Header & Filters */}
      <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-navy-50 text-navy-800 flex items-center justify-center font-bold">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900">Live Civic Issue Map</h3>
            <p className="text-[11px] text-gray-500">Spatial distribution of municipal grievances</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 bg-gray-50 px-2 py-1 rounded-lg border border-gray-200">
            <Filter className="w-3.5 h-3.5 text-gray-500" />
            <select 
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-transparent text-xs font-bold text-gray-700 outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-gray-50 px-2 py-1 rounded-lg border border-gray-200">
            <Info className="w-3.5 h-3.5 text-gray-500" />
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-xs font-bold text-gray-700 outline-none"
            >
              <option value="all">All Statuses</option>
              {statuses.map(st => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Map Content */}
      <div className="flex-1 relative z-0">
        {(() => {
          const orgMapCenter = portalContent?.orgSettings?.mapCenter;
          const computedCenter =
            orgMapCenter && orgMapCenter.lat != null && orgMapCenter.lng != null
              ? [Number(orgMapCenter.lat), Number(orgMapCenter.lng)]
              : mapComplaints.length > 0
                ? [
                    mapComplaints.reduce((acc, c) => acc + Number(c.latitude), 0) / mapComplaints.length,
                    mapComplaints.reduce((acc, c) => acc + Number(c.longitude), 0) / mapComplaints.length,
                  ]
                : null;

          if (!computedCenter) {
            return (
              <div className="h-full w-full flex flex-col items-center justify-center bg-gray-50 text-gray-500 p-6 text-center">
                <MapPin className="w-8 h-8 mb-2 text-gray-400" />
                <p className="text-sm font-semibold text-navy-900">No geo-tagged complaints to display</p>
                <p className="text-xs text-gray-500 mt-1">
                  Map center will appear automatically from organization settings or geo-tagged complaints.
                </p>
              </div>
            );
          }

          return (
            <MapContainer
              center={computedCenter}
              zoom={orgMapCenter?.zoom || 11}
              style={{ height: '100%', width: '100%' }}
            >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {mapComplaints.map(c => (
            <CircleMarker
              key={c.id}
              center={[c.latitude, c.longitude]}
              radius={8}
              pathOptions={{
                fillColor: getMarkerColor(c),
                fillOpacity: 0.8,
                color: '#fff',
                weight: 2
              }}
            >
              <Popup className="portal-popup">
                <div className="p-1 space-y-2 min-w-[180px]">
                  <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-1.5">
                    <span className="text-[10px] font-bold text-navy-800 bg-navy-50 px-1.5 py-0.5 rounded-[2px]">#{c.id}</span>
                    <span className="text-[10px] font-bold text-gray-500 uppercase">{c.category}</span>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-navy-900 leading-tight">{c.title}</h4>
                    <p className="text-[10px] text-gray-500 mt-1 flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5" />
                      {c.location}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div>
                      <p className="text-gray-400 font-medium">Status</p>
                      <p className="font-bold text-navy-800">{c.status}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 font-medium">Urgency</p>
                      <p className={`font-bold ${['High', 'Critical'].includes(c.urgency) ? 'text-status-breachedText' : 'text-navy-800'}`}>{c.urgency}</p>
                    </div>
                  </div>
                  <div className="pt-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-gray-500">Support: <strong className="text-navy-800">{c.upvotes}</strong></span>
                    <Link 
                      to="/admin/queue" 
                      className="text-[10px] font-bold text-navy-800 hover:underline flex items-center gap-0.5"
                    >
                      View in Queue
                      <ExternalLink className="w-2.5 h-2.5" />
                    </Link>
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
          <MapResizer bounds={bounds} />
            </MapContainer>
          );
        })()}

        {/* Legend Overlay */}
        <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm p-3 rounded-lg border border-gray-200 shadow-sm z-[1000] text-[10px] space-y-2">
          <p className="font-bold text-gray-900 border-b border-gray-200 pb-1 mb-1">Map Legend</p>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22c55e]" />
            <span>Resolved / Closed</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" />
            <span>Critical / High Urgency</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#f97316]" />
            <span>Assigned / In Progress</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22c55e]" />
            <span>Low Urgency</span>
          </div>
          <div className="flex items-center gap-2 border-t border-gray-200 pt-1 mt-1">
            <AlertCircle className="w-3 h-3 text-amber-600" />
            <span className="font-bold">{noCoordsCount} tickets without GPS</span>
          </div>
        </div>
      </div>
    </div>
  );
};
