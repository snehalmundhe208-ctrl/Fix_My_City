import React, { useState } from 'react';
import {
  Award, Gift, Bus, ShoppingBag, Trees, Receipt, ShieldCheck,
  CheckCircle2, Sparkles, AlertCircle, ArrowRight, DollarSign,
  Fuel, HelpCircle, Trophy
} from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/common/PageHeader';

export const CitizenRewardsPage = () => {
  const { complaints, rewardsCatalog, rewardPoints, redeemedRewards, redeemReward } = useCivic();
  const { currentUser } = useAuth();
  const [activeModalVoucher, setActiveModalVoucher] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);

  const myComplaintsCount = complaints.filter(
    c => c.citizenEmail && currentUser?.email && c.citizenEmail.toLowerCase() === currentUser.email.toLowerCase()
  ).length;
  const resolvedCount = complaints.filter(
    c => c.citizenEmail && currentUser?.email && c.citizenEmail.toLowerCase() === currentUser.email.toLowerCase() && c.status === 'Resolved'
  ).length;

  const earningTiles = [
    { title: `Reported ${myComplaintsCount} verified issues`, points: `+${myComplaintsCount * 15} pts`, desc: "Verified through your registered citizen account", icon: Award },
    { title: `${resolvedCount} resolved civic tickets`, points: "SLA Tracked", desc: "Tracked to completion by municipal officers", icon: CheckCircle2 },
    { title: `Current redeemable balance`, points: `${rewardPoints} pts`, desc: "Earned from civic reporting & delay redressal", icon: Sparkles }
  ];

  const badges = [
    { name: "Clean City Guardian", level: "Tier 1", icon: "🛡️", desc: "Reported 1+ verified civic issues", unlocked: myComplaintsCount >= 1 },
    { name: "Active Reporter", level: "Tier 2", icon: "🥇", desc: "Reported 3+ civic issues", unlocked: myComplaintsCount >= 3 },
    { name: "Resolution Partner", level: "Tier 3", icon: "🌟", desc: "2+ reported issues marked resolved", unlocked: resolvedCount >= 2 },
    { name: "Reward Achiever", level: "Bonus", icon: "🌱", desc: "Accumulated 200+ civic points", unlocked: rewardPoints >= 200 }
  ];

  const handleRedeem = async (reward) => {
    if (isRedeeming) return;
    setErrorMessage('');
    setIsRedeeming(true);
    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `redeem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      const result = await redeemReward(reward, idempotencyKey);
      if (result.success) {
        setActiveModalVoucher(result.voucher);
      } else {
        setErrorMessage(result.message);
      }
    } finally {
      setIsRedeeming(false);
    }
  };

  const getRewardIcon = (iconName) => {
    switch (iconName) {
      case 'Bus': return Bus;
      case 'ShoppingBag': return ShoppingBag;
      case 'Award': return Award;
      case 'Trees': return Trees;
      case 'Receipt': return Receipt;
      default: return Gift;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Citizen Rewards & Civic Guarantee"
        subtitle="Earn civic points for active neighborhood reporting and unlock municipal incentives"
        breadcrumb={[{ label: 'Citizen Dashboard', to: '/dashboard' }, { label: 'Rewards' }]}
        rightContent={
          <button
            type="button"
            onClick={() => {
              const firstAffordable = rewardsCatalog.find(r => r.points <= rewardPoints);
              if (firstAffordable) handleRedeem(firstAffordable);
              else alert("Keep participating to earn more points!");
            }}
            className="btn-saffron min-h-[44px]"
          >
            <Gift className="w-4 h-4" aria-hidden="true" />
            <span>Redeem Points</span>
          </button>
        }
      />

      {errorMessage && (
        <div className="p-3 bg-red-50 text-red-700 text-xs font-semibold rounded-xl border border-red-200">
          {errorMessage}
        </div>
      )}

      {/* Your Balance Card: Big Amber Number + 3 Earning Tiles */}
      <div className="portal-card p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Balance Display (~4 cols) */}
          <div className="lg:col-span-4 p-5 rounded-portal bg-status-pendingBg border border-status-pendingBorder/60 text-center lg:text-left">
            <span className="text-xs font-bold text-status-pendingText uppercase tracking-wider block">
              YOUR CIVIC BALANCE
            </span>
            <div className="text-4xl sm:text-5xl font-bold text-navy-800 my-2 tracking-tight">
              {rewardPoints}
            </div>
            <p className="text-xs text-portal-textSecondary font-medium">
              Available points ready for instant voucher redemption
            </p>
            <div className="mt-3 pt-2.5 border-t border-status-pendingBorder/40 flex items-center justify-center lg:justify-start gap-1.5 text-xs text-status-pendingText font-semibold">
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Earn +15 pts per valid complaint</span>
            </div>
          </div>

          {/* Right 3 Earning Tiles (~8 cols) */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {earningTiles.map((tile, idx) => {
              const Icon = tile.icon;
              return (
                <div
                  key={idx}
                  className="p-4 rounded-portal border border-portal-border bg-portal-surfaceMuted/60 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="w-8 h-8 rounded-portal bg-navy-800 text-white flex items-center justify-center">
                        <Icon className="w-4 h-4 text-portal-saffron" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-bold text-navy-800 bg-navy-50 px-2 py-0.5 rounded-[2px] border border-navy-200">
                        {tile.points}
                      </span>
                    </div>
                    <h4 className="text-xs sm:text-sm font-bold text-portal-text leading-snug">
                      {tile.title}
                    </h4>
                  </div>
                  <p className="text-xs text-portal-textMuted mt-2">
                    {tile.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Redeemable Rewards Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b-2 border-navy-800 pb-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-navy-800 uppercase tracking-wide">
              Redeemable Rewards Catalog
            </h2>
            <p className="text-xs text-portal-textMuted">
              Exchange your points for city transit passes, utility discounts, and municipal vouchers
            </p>
          </div>
          <span className="text-xs font-semibold text-portal-textMuted hidden sm:inline">Instant Digital Delivery</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rewardsCatalog.map((reward) => {
            const Icon = getRewardIcon(reward.icon);
            const canAfford = rewardPoints >= reward.points;

            return (
              <div
                key={reward.id}
                className="portal-card p-5 flex flex-col justify-between hover:border-navy-800 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-portal bg-navy-50 text-navy-800 flex items-center justify-center border border-navy-200">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="status-pending">
                      {reward.points} pts
                    </span>
                  </div>

                  <span className="text-[11px] font-bold uppercase tracking-wider text-navy-800 bg-navy-50 border border-navy-200 px-2 py-0.5 rounded-[2px]">
                    {reward.category}
                  </span>

                  <h3 className="text-base font-bold text-portal-text mt-2">
                    {reward.title}
                  </h3>

                  <p className="text-xs text-portal-textSecondary mt-1 leading-relaxed">
                    {reward.description}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-portal-border flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold ${canAfford ? 'text-status-resolvedText' : 'text-portal-textMuted'}`}>
                    {canAfford ? 'Points Available' : `Need ${reward.points - rewardPoints} more pts`}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleRedeem(reward)}
                    disabled={!canAfford || isRedeeming}
                    className={canAfford && !isRedeeming ? 'btn-primary text-xs py-2 px-3' : 'btn bg-portal-surfaceMuted text-portal-textMuted border border-portal-border text-xs py-2 px-3 cursor-not-allowed'}
                  >
                    {isRedeeming ? 'Redeeming...' : 'Redeem Voucher'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Extra Feature: Badges for Citizens & Civic Compensation Guarantee */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Citizen Badges (~6 cols) */}
        <div className="lg:col-span-6 bg-white rounded-card border border-gray-200/90 shadow-card p-6">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-navy-800 text-white flex items-center justify-center">
                <Trophy className="w-4 h-4 text-amber-400" />
              </div>
              <h3 className="text-base font-bold text-gray-900">Citizen Recognition Badges</h3>
            </div>
            <span className="text-xs text-emerald-600 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              3 of 4 Unlocked
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {badges.map((b, i) => (
              <div
                key={i}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  b.unlocked
                    ? 'border-gray-200 bg-white shadow-sm'
                    : 'border-gray-100 bg-gray-50/60 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{b.icon}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                    {b.level}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-gray-900 mt-2">{b.name}</h4>
                <p className="text-[10px] text-gray-500 mt-1 leading-normal">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Civic Service Guarantee & SLA Delay Compensation (~6 cols) */}
        <div className="lg:col-span-6 bg-white rounded-card border border-gray-200/90 shadow-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-gray-900">Civic Service Guarantee & Compensation</h3>
              </div>
              <span className="text-xs text-gray-400">Charter 2026</span>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              FixMyCity includes a statutory <strong>Delay Redressal Guarantee</strong>. If your reported grievance is not resolved within the municipal SLA deadline, our central administration awards immediate civic compensation:
            </p>

            <div className="grid grid-cols-3 gap-2.5 my-4">
              <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 text-center">
                <DollarSign className="w-5 h-5 text-emerald-700 mx-auto mb-1" />
                <span className="text-xs font-bold text-emerald-900 block">Cash DBT</span>
                <span className="text-[10px] text-emerald-700">₹150 - ₹500 credit</span>
              </div>
              <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-center">
                <Fuel className="w-5 h-5 text-amber-700 mx-auto mb-1" />
                <span className="text-xs font-bold text-amber-900 block">Fuel Voucher</span>
                <span className="text-[10px] text-amber-700">Petrol / Diesel rebate</span>
              </div>
              <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-center">
                <ShoppingBag className="w-5 h-5 text-blue-700 mx-auto mb-1" />
                <span className="text-xs font-bold text-blue-900 block">Ration Subsidies</span>
                <span className="text-[10px] text-blue-700">Fair price grocery disc.</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-500 flex items-center justify-between">
            <span>Sample awarded: #CM-8890 received ₹200 for 18h sewer lid delay</span>
            <span className="font-bold text-emerald-600">Active</span>
          </div>
        </div>
      </div>

      {/* Voucher Claimed Modal */}
      {activeModalVoucher && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-card max-w-sm w-full p-6 text-center shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Voucher Claimed!</h3>
            <p className="text-xs text-gray-500 mt-1">{activeModalVoucher.title}</p>

            <div className="my-5 p-4 bg-gray-50 rounded-xl border border-dashed border-navy-800 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">YOUR COUPON CODE</span>
              <p className="text-lg font-mono font-bold text-navy-800 tracking-wider">
                {activeModalVoucher.code}
              </p>
              <p className="text-[11px] text-gray-500">Present this QR/code at municipal transit or partner outlets</p>
            </div>

            <button
              type="button"
              onClick={() => setActiveModalVoucher(null)}
              className="w-full py-2.5 rounded-lg bg-navy-800 text-white font-bold text-xs"
            >
              Done & Return
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
