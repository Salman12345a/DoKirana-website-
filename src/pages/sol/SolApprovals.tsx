import { useState, useEffect } from "react";
import {
  Store,
  UtensilsCrossed,
  Users,
  Search,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  MapPin,
  Phone,
  RefreshCw,
} from "lucide-react";
import {
  listSolEntities,
  approveSolEntity,
  SolEntityItem,
  SolEntityType,
} from "../../services/solService";

const TABS: Array<{ key: SolEntityType; label: string; icon: typeof Store }> = [
  { key: "kirana", label: "Kirana Stores", icon: Store },
  { key: "restaurant", label: "Restaurants", icon: UtensilsCrossed },
  { key: "operator", label: "Area Operators", icon: Users },
];

const SolApprovals = () => {
  const [activeTab, setActiveTab] = useState<SolEntityType>("kirana");
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [onlyMine, setOnlyMine] = useState<boolean>(false);
  const [search, setSearch] = useState<string>("");
  const [items, setItems] = useState<SolEntityItem[]>([]);
  const [stateName, setStateName] = useState<string>("");
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const getApiStatusValue = (tab: SolEntityType, filter: string) => {
    if (filter === "all") return "all";
    if (filter === "pending") return tab === "operator" ? "pending_review" : "pending";
    if (filter === "approved") return tab === "operator" ? "active" : "approved";
    return filter;
  };

  const fetchItems = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listSolEntities({
        type: activeTab,
        status: getApiStatusValue(activeTab, statusFilter),
        onlyMine,
        search: search.trim() || undefined,
        limit: 50,
      });
      setItems(res.items || []);
      setTotal(res.total || 0);
      setStateName(res.state || "");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to fetch state records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [activeTab, statusFilter, onlyMine]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchItems();
  };

  const handleApprove = async (item: SolEntityItem) => {
    setApprovingId(item._id);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await approveSolEntity({ type: item.entityType, id: item._id });
      setSuccessMsg(res.message);
      await fetchItems();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setApprovingId(null);
    }
  };

  const isApproved = (item: SolEntityItem) =>
    item.entityType === "operator" ? item.status === "active" : item.status === "approved";

  return (
    <div className="space-y-5">
      {/* Tabs + Scope Pill */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1 gap-1 shadow-xs">
          {TABS.map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveTab(key);
                  setSuccessMsg(null);
                  setError(null);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-teal-600 text-white shadow-xs"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {stateName && (
          <div className="inline-flex items-center gap-1.5 bg-teal-50 border border-teal-200 text-teal-800 px-3 py-1.5 rounded-xl text-xs font-semibold">
            <MapPin size={13} />
            <span>Showing {stateName} only ({total})</span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { value: "pending", label: "Pending Approval" },
            { value: "approved", label: "Approved" },
            { value: "all", label: "All in State" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                statusFilter === opt.value
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
              }`}
            >
              {opt.label}
            </button>
          ))}

          <label className="inline-flex items-center gap-2 ml-2 text-xs font-medium text-gray-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
              className="rounded border-gray-300 text-teal-600 focus:ring-teal-500"
            />
            Approved by me only
          </label>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, pincode..."
              className="pl-8 pr-3 py-2 border border-gray-200 rounded-xl text-xs w-64 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            Search
          </button>
          <button
            type="button"
            onClick={fetchItems}
            className="p-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} />
          </button>
        </form>
      </div>

      {activeTab === "restaurant" && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs text-amber-900">
          <strong>Note:</strong> SOL approves restaurant profile registration (<code>status: approved</code>). FSSAI verification remains strictly Admin-managed before a restaurant goes live.
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs sm:text-sm text-rose-800 flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs sm:text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* List */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-500 gap-2 text-sm">
            <Loader2 size={18} className="animate-spin text-teal-600" />
            <span>Loading {activeTab} records in {stateName || "your state"}...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">
            No matching {activeTab} records found in your state.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {items.map((item) => {
              const approved = isApproved(item);
              const isSuspendedOperator =
                item.entityType === "operator" && item.status === "suspended";

              return (
                <div
                  key={item._id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-900 text-sm">{item.name}</span>
                      {item.operatorId && (
                        <span className="text-[11px] font-mono bg-teal-100 text-teal-800 px-2 py-0.5 rounded font-semibold">
                          {item.operatorId}
                        </span>
                      )}
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          approved
                            ? "bg-emerald-100 text-emerald-800"
                            : isSuspendedOperator
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.entityType === "restaurant" && (
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            item.fssaiVerified
                              ? "bg-teal-100 text-teal-800"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          FSSAI: {item.fssaiVerified ? "Verified" : "Admin Pending"}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone size={12} /> {item.phone}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} /> Pincode: <strong>{item.pincode || "—"}</strong>
                        {item.area ? ` · ${item.area}` : ""}
                        {item.city ? `, ${item.city}` : ""}
                      </span>
                      {item.ownerName && <span>Owner: {item.ownerName}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {approved ? (
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                        <CheckCircle2 size={14} />
                        Approved
                      </span>
                    ) : isSuspendedOperator ? (
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">
                        Admin Review Required
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleApprove(item)}
                        disabled={approvingId === item._id}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                      >
                        {approvingId === item._id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <ShieldCheck size={14} />
                        )}
                        {approvingId === item._id ? "Approving..." : "Approve"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default SolApprovals;
