import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Cpu,
  Database,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { escalationApi } from '../../api/escalation';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/common/PageHeader';
import { formatUtcToKolkata } from '../../utils/dateTime';

export const AdminModelCardPage = () => {
  const { isSuperAdmin } = useAuth();
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [training, setTraining] = useState(false);

  const loadCard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await escalationApi.getModelCard();
      setCard(res);
    } catch (err) {
      setCard(null);
      setError(err.message || 'Model card unavailable (model not trained yet).');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCard();
  }, []);

  const handleTrain = async () => {
    setTraining(true);
    setError('');
    try {
      const res = await escalationApi.trainBreachModel();
      setCard(res);
    } catch (err) {
      setError(err.message || 'Failed to train breach prediction model.');
    } finally {
      setTraining(false);
    }
  };

  const cm = card?.confusion_matrix || [
    [0, 0],
    [0, 0],
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="SLA Breach Risk Model Card"
        subtitle="Model provenance, chronological validation metrics, features, and documented limitations"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Model Card' }]}
        rightContent={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadCard}
              disabled={loading}
              className="btn-secondary text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={handleTrain}
                disabled={training}
                className="btn-primary text-xs"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>{training ? 'Training...' : 'Retrain Model'}</span>
              </button>
            )}
          </div>
        }
      />

      {loading && !card ? (
        <div className="portal-card p-8 animate-pulse space-y-4">
          <div className="h-5 w-48 bg-[#E9DFD1] rounded" />
          <div className="h-24 w-full bg-[#E9DFD1] rounded" />
        </div>
      ) : error && !card ? (
        <div className="portal-card p-6 border-amber-300 bg-amber-50 space-y-3">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <p className="text-xs text-amber-800">
            Run <code className="font-mono bg-white px-1.5 py-0.5 rounded border">python ml/train_breach_model.py</code> or click Retrain Model (SuperAdmin) to generate <code className="font-mono">breach_model.joblib</code> and <code className="font-mono">metrics.json</code>.
          </p>
        </div>
      ) : card ? (
        <>
          {/* Simulated vs Production Warning / Limitations */}
          <div
            className={`rounded-[12px] border p-4 flex items-start gap-3 ${
              card.is_demo_data
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-[#FAF6F0] border-[#D8CCB9] text-[#2B211B]'
            }`}
          >
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <p className="font-bold text-sm">
                Training Dataset: {card.data_source} ({card.total_count} records)
              </p>
              <p>{card.limitations}</p>
            </div>
          </div>

          {/* Key Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="portal-card p-4 space-y-1">
              <span className="text-xs font-semibold text-[#6B5D52] flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" /> Selected Model
              </span>
              <p className="text-base font-extrabold text-[#2B211B]">{card.chosen_model}</p>
              <p className="text-[11px] text-[#6B5D52]">
                Last trained: {card.trained_at ? formatUtcToKolkata(card.trained_at) : '-'}
              </p>
            </div>

            <div className="portal-card p-4 space-y-1">
              <span className="text-xs font-semibold text-[#6B5D52] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" /> ROC-AUC (Test)
              </span>
              <p className="text-2xl font-extrabold text-[#2B211B] tabular-nums">{card.roc_auc}</p>
              <p className="text-[11px] text-[#6B5D52]">Chronological 80/20 split</p>
            </div>

            <div className="portal-card p-4 space-y-1">
              <span className="text-xs font-semibold text-[#6B5D52] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" /> Precision / Recall
              </span>
              <p className="text-xl font-extrabold text-[#2B211B] tabular-nums">
                {card.precision} / {card.recall}
              </p>
              <p className="text-[11px] text-[#6B5D52]">Test positive rate: {card.positive_rate_test}</p>
            </div>

            <div className="portal-card p-4 space-y-1">
              <span className="text-xs font-semibold text-[#6B5D52] flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" /> Train / Test Split
              </span>
              <p className="text-xl font-extrabold text-[#2B211B] tabular-nums">
                {card.train_count} / {card.test_count}
              </p>
              <p className="text-[11px] text-[#6B5D52]">No random shuffle (leak-free)</p>
            </div>
          </div>

          {/* Confusion Matrix & Candidate Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="portal-card p-5 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#2B211B]">
                Confusion Matrix (Test Set)
              </h2>
              <table className="w-full text-center border-collapse text-xs">
                <thead>
                  <tr className="bg-[#E9DFD1] text-[#4A3F35]">
                    <th className="p-2.5 border border-[#D8CCB9]">Actual \ Predicted</th>
                    <th className="p-2.5 border border-[#D8CCB9]">On Time (0)</th>
                    <th className="p-2.5 border border-[#D8CCB9]">Breached (1)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-2.5 border border-[#D8CCB9] font-bold bg-[#F3ECE2]">Actual On Time (0)</td>
                    <td className="p-3 border border-[#D8CCB9] font-extrabold text-emerald-800 bg-emerald-50">{cm[0]?.[0] ?? 0}</td>
                    <td className="p-3 border border-[#D8CCB9] font-bold text-amber-800 bg-amber-50">{cm[0]?.[1] ?? 0}</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 border border-[#D8CCB9] font-bold bg-[#F3ECE2]">Actual Breached (1)</td>
                    <td className="p-3 border border-[#D8CCB9] font-bold text-red-800 bg-red-50">{cm[1]?.[0] ?? 0}</td>
                    <td className="p-3 border border-[#D8CCB9] font-extrabold text-emerald-800 bg-emerald-50">{cm[1]?.[1] ?? 0}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="portal-card p-5 space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#2B211B] flex items-center gap-2">
                <BarChart3 className="w-4 h-4" /> Candidate Models Evaluated
              </h2>
              <div className="space-y-2.5">
                {Object.entries(card.candidates || {}).map(([name, m]) => (
                  <div
                    key={name}
                    className={`p-3 rounded-[10px] border flex items-center justify-between gap-4 text-xs ${
                      name === card.chosen_model
                        ? 'bg-[#E9DFD1] border-[#3D312A]'
                        : 'bg-[#FAF6F0] border-[#D8CCB9]'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-[#2B211B]">
                        {name} {name === card.chosen_model && '(Selected)'}
                      </p>
                      <p className="text-[11px] text-[#6B5D52]">
                        Precision: {m.precision} &bull; Recall: {m.recall}
                      </p>
                    </div>
                    <span className="font-extrabold text-[#2B211B] tabular-nums">
                      AUC {m.roc_auc}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Features */}
          <div className="portal-card p-5 space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#2B211B]">
              Input Features ({(card.features || []).length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {(card.features || []).map((f) => (
                <span
                  key={f}
                  className="px-3 py-1 rounded-full bg-[#E9DFD1] border border-[#D8CCB9] text-xs font-semibold text-[#2B211B]"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
