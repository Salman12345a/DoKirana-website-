import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  CheckSquare,
  Shield,
  MapPin,
  LogOut,
} from "lucide-react";
import { clearSolSession, getStoredSolData } from "../../services/solService";

const navItems = [
  { to: "/sol/dashboard", icon: LayoutDashboard, label: "Dashboard & Quick Approve" },
  { to: "/sol/approvals", icon: CheckSquare, label: "State Approvals" },
];

const SolSidebar = () => {
  const navigate = useNavigate();
  const sol = getStoredSolData();

  const handleLogout = () => {
    clearSolSession();
    navigate("/sol/login", { replace: true });
  };

  return (
    <aside className="w-64 flex-shrink-0 min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 flex flex-col shadow-xl">
      {/* Brand */}
      <div className="px-6 py-5 border-b border-slate-700 flex items-center gap-3">
        <img
          src="/assets/Logo.png"
          alt="DK Point Logo"
          className="w-10 h-10 object-contain rounded-xl bg-white/10 p-1 shadow-sm"
        />
        <div>
          <h1 className="text-white text-lg font-bold tracking-tight">DK Point</h1>
          <p className="text-teal-300 text-xs mt-0.5 font-medium">State Operations Lead</p>
        </div>
      </div>

      {/* SOL Identity & Territory */}
      {sol && (
        <div className="px-6 py-4 border-b border-slate-700">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-full bg-teal-600 flex items-center justify-center">
              <Shield size={16} className="text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-white font-semibold text-sm truncate">{sol.name}</p>
              {sol.solId && (
                <p className="text-slate-400 text-[11px] font-mono">{sol.solId}</p>
              )}
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-teal-900/60 border border-teal-700/60 text-teal-200 px-2.5 py-1 rounded-lg text-xs font-semibold">
            <MapPin size={12} className="text-teal-400" />
            <span>{sol.state}</span>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-teal-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-700 hover:text-white"
              }`
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-slate-700/80">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-700/70 hover:bg-rose-600 text-slate-200 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <LogOut size={15} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};

export default SolSidebar;
