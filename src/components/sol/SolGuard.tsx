import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { isSolSessionValid } from "../../services/solService";

interface SolGuardProps {
  children: React.ReactNode;
}

/**
 * SolGuard — protects /sol/* portal routes.
 * Reads solAccessToken ONLY. Never touches admin or operator tokens.
 */
const SolGuard = ({ children }: SolGuardProps) => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!location.pathname.startsWith("/sol")) return;
    if (location.pathname === "/sol/login") return;

    if (!isSolSessionValid()) {
      navigate("/sol/login", { replace: true });
    }
  }, [navigate, location.pathname]);

  return <>{children}</>;
};

export default SolGuard;
