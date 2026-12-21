import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, Check, CheckCheck, X } from 'lucide-react';
import { apiClient } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export const NotificationBell = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const fetchNotifications = async () => {
    try {
      const data = await apiClient.get('/notifications');
      setNotifications(data);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  useEffect(() => {
    if (currentUser) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [currentUser]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (id) => {
    try {
      await apiClient.put(`/notifications/${id}/read`, {});
      setNotifications(notifications.map(n => n.id === id ? { ...n, isRead: true } : n));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await apiClient.put('/notifications/read-all', {});
      setNotifications(notifications.map(n => ({ ...n, isRead: true })));
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    }
  };

  const handleNotificationClick = (n) => {
    if (!n.isRead) markAsRead(n.id);
    setIsOpen(false);
    if (n.complaintId) {
      const target = currentUser.role === 'Admin' ? '/admin/queue' : `/track?id=${n.complaintId}`;
      navigate(target);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#E9DFD1] hover:bg-[#D8CCB9]/70 text-[#3D312A] border border-[#D8CCB9] transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#9E473D] text-[#FAF6F0] text-[10px] font-bold rounded-full flex items-center justify-center border border-[#FAF6F0]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-[#FAF6F0] rounded-[16px] shadow-xl border border-[#D8CCB9] z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D8CCB9] bg-[#E9DFD1] flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#2B211B] uppercase tracking-wider">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-[10px] font-bold text-navy-600 hover:underline flex items-center gap-1"
              >
                <CheckCheck className="w-3 h-3" />
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-portal-border">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <BellOff className="w-8 h-8 text-portal-borderStrong mx-auto mb-2" />
                <p className="text-xs text-portal-textMuted font-medium">No notifications yet</p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  className={`px-4 py-3 hover:bg-portal-surfaceMuted cursor-pointer transition-colors relative group ${!n.isRead ? 'bg-navy-50/50' : ''}`}
                >
                  {!n.isRead && (
                    <div className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-navy-800 rounded-full" />
                  )}
                  <div className="flex flex-col gap-1">
                    <p className={`text-xs leading-relaxed ${!n.isRead ? 'font-bold text-navy-900' : 'text-portal-textPrimary'}`}>
                      {n.message}
                    </p>
                    <span className="text-[10px] text-portal-textMuted flex items-center gap-2">
                       {new Date(n.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                       {n.complaintId && <span className="font-bold text-navy-700">#{n.complaintId}</span>}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
          
          {notifications.length > 0 && (
            <div className="px-4 py-2 bg-portal-surfaceMuted border-t border-portal-border text-center">
              <button 
                onClick={() => setIsOpen(false)}
                className="text-[10px] font-bold text-portal-textMuted hover:text-navy-800 transition-colors"
                >
                Close Panel
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
