import { Navigate, useLocation } from "react-router";
import { hasValidSession } from "../services/auth";

export default function RequireAuth({ children }) {
  const location = useLocation();
  if (!hasValidSession()) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
