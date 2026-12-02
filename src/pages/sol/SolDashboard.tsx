import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Store,
  UtensilsCrossed,
  Users,
  Search,
  Phone,
  MapPin,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ArrowRight,
  Clock,
} from "lucide-react";
import {
  getSolDashboard,
  lookupSolEntityByPhone,
  approveSolEntity,
  SolDashboardData,
  SolEntityItem,
  SolEntityType,
} from "../../services/solService";

const ENTITY_OPTIONS: Array<{ value: SolEntityType; label: string }> = [
  { value: "kirana", label: "Kirana Store" },
  { value: "restaurant", label: "Restaurant / Hotel" },
  { value: "operator", label: "Area Operator" },
];

const SolDashboard = () => {
  const [dashboard, setDashboard] = useState<SolDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick Approve by Phone state
  const [lookupType, setLookupType] = useState<SolEntityType>("kirana");
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupResult, setLookupResult] = useState<SolEntityItem | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [approveSuccess, setApproveSuccess] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getSolDashboard();
      setDashboard(res.dashboard);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load SOL dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setApproveSuccess(null);
    setLookupResult(null);

    const cleanPhone = lookupPhone.replace(/\D/g, "").slice(-10);
    if (cleanPhone.length !== 10) {
      setLookupError("Enter a valid 10-digit mobile number.");
      return;
    }

    setLookingUp(true);
    try {
      const res = await lookupSolEntityByPhone(lookupType, cleanPhone);
      setLookupResult(res.item);
    } catch (err: unknown) {
      setLookupError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLookingUp(false);
    }
  };

  const handleApproveLookup = async () => {
    if (!lookupResult) return;
    setApproving(true);
    setLookupError(null);
    setApproveSuccess(null);
    try {
      const res = await approveSolEntity({
        type: lookupResult.entityType,
        id: lookupResult._id,
      });
      setLookupResult(res.item);
      setApproveSuccess(res.message);
      await loadDashboard();
    } catch (err: unknown) {
      setLookupError(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setApproving(false);
    }
  };

  if (loading && !dashboard) {
    return (
      <div className="flex items-center justify-center py-24 text-gray-500 gap-2">
        <Loader2 className="animate-spin text-teal-600" size={22} />
        <span className="text-sm font-medium">Loading state operations dashboard...</span>
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AlertCircle size={20} className="text-rose-600" />
          <span className="text-sm font-medium">{error}</span>
        </div>
        <button
          onClick={loadDashboard}
          className="px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const isAlreadyApproved = (item: SolEntityItem) =>
    item.entityType === "operator"
      ? item.status === "active"
      : item.status === "approved";

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-teal-800 rounded-2xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div>
          <div className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full text-xs font-semibold text-teal-200 mb-2">
            <MapPin size={13} />
            <span>Exclusive Territory: {dashboard?.sol.state}</span>
          </div>
          <h2 className="text-2xl font-bold">Welcome, {dashboard?.sol.name}</h2>
          <p className="text-slate-300 text-xs mt-1">
            You can view and approve Kirana stores, Restaurants, and Area Operators whose pincodes fall under{" "}
            <span className="font-semibold text-white">{dashboard?.sol.state}</span>.
          </p>
        </div>
        <button
          onClick={loadDashboard}
          className="self-start sm:self-center inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border-2 border-teal-500/30 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
              Operators Approved By You
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <ShieldCheck size={18} />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-gray-900">
            {dashboard?.operatorsApprovedByMe ?? 0}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Total in {dashboard?.sol.state}: {dashboard?.counts.operator.active ?? 0} active
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Kirana Stores
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Store size={18} />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-gray-900">
            {dashboard?.counts.kirana.pending ?? 0}
            <span className="text-sm font-medium text-amber-600 ml-1.5">pending</span>
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {dashboard?.counts.kirana.approved ?? 0} approved · {dashboard?.counts.kirana.total ?? 0} total
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Restaurants / Hotels
            </span>
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <UtensilsCrossed size={18} />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-gray-900">
            {dashboard?.counts.restaurant.pending ?? 0}
            <span className="text-sm font-medium text-orange-600 ml-1.5">pending</span>
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {dashboard?.counts.restaurant.approved ?? 0} approved · FSSAI managed by Admin
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Pending Operators
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users size={18} />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-gray-900">
            {dashboard?.counts.operator.pending ?? 0}
            <span className="text-sm font-medium text-indigo-600 ml-1.5">pending</span>
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {dashboard?.counts.operator.total ?? 0} total in {dashboard?.sol.state}
          </p>
        </div>
      </div>

      {/* Quick Approve by Phone Number */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              Quick Approve by Phone Number
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Enter a Kirana Store, Restaurant, or Area Operator phone number registered in{" "}
              {dashboard?.sol.state}. Cross-state lookups are automatically blocked.
            </p>
          </div>
          <Link
            to="/sol/approvals"
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
          >
            View All State Approvals <ArrowRight size={14} />
          </Link>
        </div>

        <form onSubmit={handleLookup} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Partner Type
            </label>
            <select
              value={lookupType}
              onChange={(e) => {
                setLookupType(e.target.value as SolEntityType);
                setLookupResult(null);
                setLookupError(null);
                setApproveSuccess(null);
              }}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {ENTITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              10-Digit Phone Number
            </label>
            <div className="flex">
              <span className="inline-flex items-center px-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-xl text-gray-600 text-sm">
                +91
              </span>
              <input
                type="tel"
                value={lookupPhone}
                onChange={(e) =>
                  setLookupPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                placeholder="9876543210"
                maxLength={10}
                className="flex-1 px-3 py-2.5 border border-gray-300 rounded-r-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={lookingUp || lookupPhone.length < 10}
              className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {lookingUp ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              Find Record
            </button>
          </div>
        </form>

        {lookupError && (
          <div className="mt-4 p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs sm:text-sm text-rose-800 flex items-start gap-2.5">
            <AlertCircle size={17} className="text-rose-600 flex-shrink-0 mt-0.5" />
            <span className="font-medium">{lookupError}</span>
          </div>
        )}

        {approveSuccess && (
          <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs sm:text-sm text-emerald-800 flex items-start gap-2.5">
            <CheckCircle2 size={17} className="text-emerald-600 flex-shrink-0 mt-0.5" />
            <span className="font-medium">{approveSuccess}</span>
          </div>
        )}

        {lookupResult && (
          <div className="mt-5 p-5 rounded-2xl border border-gray-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold text-gray-900">{lookupResult.name}</span>
                {lookupResult.operatorId && (
                  <span className="text-xs font-mono bg-teal-100 text-teal-800 px-2 py-0.5 rounded-md font-semibold">
                    {lookupResult.operatorId}
                  </span>
                )}
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                    isAlreadyApproved(lookupResult)
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {lookupResult.status}
                </span>
                {lookupResult.entityType === "restaurant" && (
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                      lookupResult.fssaiVerified
                        ? "bg-teal-100 text-teal-800"
                        : "bg-gray-200 text-gray-700"
                    }`}
                  >
                    FSSAI: {lookupResult.fssaiVerified ? "Verified by Admin" : "Pending Admin FSSAI"}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600">
                <span className="inline-flex items-center gap-1">
                  <Phone size={12} /> {lookupResult.phone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} /> Pincode: <strong>{lookupResult.pincode}</strong>
                  {lookupResult.area ? ` · ${lookupResult.area}` : ""}
                  {lookupResult.city ? `, ${lookupResult.city}` : ""}
                </span>
                {lookupResult.ownerName && (
                  <span>Owner: <strong>{lookupResult.ownerName}</strong></span>
                )}
              </div>
            </div>

            <div>
              {isAlreadyApproved(lookupResult) ? (
                <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold">
                  <CheckCircle2 size={15} />
                  Already Approved
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleApproveLookup}
                  disabled={approving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  {approving ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <ShieldCheck size={15} />
                  )}
                  {approving ? "Approving..." : "Approve Now"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Recently Approved Operators By You */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-gray-900">
              Operators Approved By You ({dashboard?.operatorsApprovedByMe ?? 0})
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Recent Area Operators approved under your SOL account in {dashboard?.sol.state}
            </p>
          </div>
        </div>

        {!dashboard?.recentApprovedOperators ||
        dashboard.recentApprovedOperators.length === 0 ? (
          <div className="text-center py-8 text-gray-400 text-sm">
            No operators approved by you yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 text-[11px] uppercase tracking-wider text-gray-500">
                  <th className="py-2.5 px-3">Operator</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3">Territory</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Approved At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {dashboard.recentApprovedOperators.map((op) => (
                  <tr key={op._id} className="hover:bg-slate-50">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-gray-900">{op.name}</div>
                      {op.operatorId && (
                        <div className="text-[11px] font-mono text-teal-700">{op.operatorId}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-gray-700">{op.phone}</td>
                    <td className="py-3 px-3 text-gray-600">
                      <span className="font-mono font-semibold">{op.pincode}</span>
                      {op.area ? ` · ${op.area}` : ""}
                      {op.city ? `, ${op.city}` : ""}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                        {op.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        {op.approvedBySolAt
                          ? new Date(op.approvedBySolAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default SolDashboard;
