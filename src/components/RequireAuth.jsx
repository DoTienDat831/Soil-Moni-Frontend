import { Navigate, useLocation } from "react-router";
import { getAccessToken } from "../services/auth";

export default function RequireAuth({ children }) {
  const location = useLocation();
  const status = getAccessToken() ? "signed-in" : "signed-out";
  if (status === "signed-out") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
