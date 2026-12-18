import React, { useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  Filter, Search, MessageSquare, ThumbsUp, Send, X,
  MapPin, PlusCircle, CheckCircle2, ChevronRight, User, ShieldCheck, Lock
} from 'lucide-react';
import { ComplaintRow } from '../components/common/ComplaintRow';
import { Mascot } from '../components/common/Mascot';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';

export const CommunityComplaintsPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { complaints, addComment } = useCivic();
  const { currentUser, isAuthenticated, isCitizen, isAdmin } = useAuth();

  const urlCategory = searchParams.get('category');
  const urlSearch = searchParams.get('search');

  const [selectedWard, setSelectedWard] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState(urlCategory || 'All');
  const [searchTerm, setSearchTerm] = useState(urlSearch || '');
  const [activeDiscussionComplaint, setActiveDiscussionComplaint] = useState(null);
  const [newCommentText, setNewCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const wards = ['All', 'Ward 12', 'Ward 5', 'Ward 8', 'Ward 14', 'Ward 3'];
  const categories = ['All', 'Garbage', 'Roads', 'Drainage', 'Streetlights', 'Water Supply'];

  // Filtering
  const filteredComplaints = complaints.filter(c => {
    const matchesWard = selectedWard === 'All' || c.ward === selectedWard;
    const matchesCategory = selectedCategory === 'All' || c.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch = !searchTerm.trim() ||
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.description.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesWard && matchesCategory && matchesSearch;
  });

  const activeComplaint = activeDiscussionComplaint
    ? (complaints.find((c) => c.id === activeDiscussionComplaint.id) || activeDiscussionComplaint)
    : null;

  const handleReportClick = () => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/report');
    } else {
      navigate('/report');
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!newCommentText.trim() || !activeComplaint || commentSubmitting) return;
    if (!isCitizen) return;

    setCommentError('');
    setCommentSubmitting(true);
    try {
      await addComment(
        activeComplaint.id,
        newCommentText.trim(),
        currentUser?.name || '',
        false
      );
      setNewCommentText('');
    } catch (err) {
      setCommentError(err?.message || 'Failed to post comment.');
    } finally {
      setCommentSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 animate-in fade-in duration-200">
      
      {/* Title & Subtitle + Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Community Grievances & Discussions
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Browse verified municipal issues, upvote priority bottlenecks, and participate in local neighborhood redressal
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleReportClick}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-xs transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Report an Issue</span>
          </button>
        </div>
      </div>

      {/* Guest Notice Banner if unauthenticated */}
      {!isAuthenticated && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Guest Browsing Mode:</strong> You can view all municipal issues. To upvote, endorse, or comment, please sign in.
            </span>
          </div>
          <Link
            to="/login?redirect=/community"
            className="px-4 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-900 text-white font-bold shrink-0 text-center transition-colors shadow-2xs"
          >
            Sign In to Participate
          </Link>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5 space-y-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Search input */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search community issues by keyword, ticket ID, or locality..."
              className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800"
            />
          </div>

          {/* Filter by Ward selector */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 shrink-0">
              <Filter className="w-4 h-4 text-navy-800" />
              <span>Ward:</span>
            </div>
            <select
              value={selectedWard}
              onChange={(e) => setSelectedWard(e.target.value)}
              className="text-xs font-bold px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-navy-800 focus:outline-none focus:ring-2 focus:ring-navy-800"
            >
              {wards.map(w => (
                <option key={w} value={w}>{w === 'All' ? 'All Municipal Wards' : w}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-gray-100">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap mr-1">
            Category:
          </span>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-navy-800 text-white font-bold shadow-2xs'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Complaints List in Single White Card */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
              Showing {filteredComplaints.length} Issues
            </span>
            {selectedWard !== 'All' && (
              <span className="text-xs font-semibold text-navy-800 bg-navy-50 border border-navy-200 px-2.5 py-0.5 rounded-full">
                {selectedWard}
              </span>
            )}
          </div>
          <span className="text-xs text-gray-500">Click any issue to view details or discussion thread</span>
        </div>

        {filteredComplaints.length === 0 ? (
          <div className="p-16 text-center space-y-2 flex flex-col items-center">
            <Mascot mood="confused" className="w-24 h-24 mb-1" />
            <p className="text-base font-bold text-gray-700">No issues found matching your filters</p>
            <p className="text-xs text-gray-400">Try clearing the search term or switching to "All Wards"</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredComplaints.map((c) => (
              <ComplaintRow
                key={c.id}
                complaint={c}
                onSelect={(comp) => setActiveDiscussionComplaint(comp)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Community Comments Drawer / Modal */}
      {activeComplaint && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 sm:p-7 shadow-2xl border border-gray-200 max-h-[85vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-gray-100">
              <div className="pr-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-navy-800 bg-navy-50 px-2.5 py-0.5 rounded">
                    #{activeComplaint.id}
                  </span>
                  <span className="text-xs text-gray-500">{activeComplaint.ward}</span>
                  <span className="text-xs font-semibold text-gray-500">• {activeComplaint.category}</span>
                </div>
                <h3 className="text-lg font-bold text-gray-900 mt-1.5 leading-snug">
                  {activeComplaint.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveDiscussionComplaint(null);
                  setCommentError('');
                }}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Description quote */}
            <div className="p-4 bg-gray-50 rounded-xl my-3 text-xs sm:text-sm text-gray-700 leading-relaxed border border-gray-100">
              {activeComplaint.description}
            </div>

            {/* Comments List */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 my-2">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                Community Discussion ({(activeComplaint.comments || []).length})
              </p>

              {(activeComplaint.comments || []).length === 0 ? (
                <p className="text-xs text-gray-400 italic py-6 text-center">
                  No comments yet on this complaint ticket.
                </p>
              ) : (
                activeComplaint.comments.map((cm) => (
                  <div
                    key={cm.id}
                    className={`p-3.5 rounded-xl text-xs space-y-1.5 ${
                      cm.isOfficial
                        ? 'bg-navy-50 border border-navy-200 text-navy-950'
                        : 'bg-gray-50 border border-gray-100 text-gray-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-gray-400" />
                        <span>{cm.user}</span>
                        {cm.isOfficial && (
                          <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded font-semibold">
                            Official Dept Response
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-gray-400">{cm.time}</span>
                    </div>
                    <p className="text-sm leading-relaxed">{cm.text}</p>
                  </div>
                ))
              )}
            </div>

            {/* Discussion Input Section based on role / guest */}
            <div className="pt-3 border-t border-gray-100">
              {!isAuthenticated ? (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
                  <span>Sign in as a Citizen to post comments or endorse this complaint.</span>
                  <Link
                    to="/login?redirect=/community"
                    className="px-3.5 py-1.5 rounded-lg bg-navy-800 text-white font-bold hover:bg-navy-900 transition-colors"
                  >
                    Sign In
                  </Link>
                </div>
              ) : isAdmin ? (
                <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs text-purple-900 flex items-center justify-between">
                  <span>Official administrative replies must be posted from the Admin Redressal Console.</span>
                  <Link
                    to="/admin/queue"
                    className="px-3.5 py-1.5 rounded-lg bg-navy-800 text-white font-bold hover:bg-navy-900 transition-colors"
                  >
                    Go to Admin Queue
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {commentError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                      {commentError}
                    </div>
                  )}
                  <form onSubmit={handlePostComment} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder="Write your input or endorse this issue..."
                      className="flex-1 text-sm px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800"
                    />
                    <button
                      type="submit"
                      disabled={!newCommentText.trim() || commentSubmitting}
                      className="px-5 py-2.5 bg-navy-800 hover:bg-navy-900 text-white text-sm font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{commentSubmitting ? 'Posting...' : 'Reply'}</span>
                    </button>
                  </form>
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
