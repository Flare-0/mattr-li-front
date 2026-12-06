import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ToastProvider } from "@/components/toast";
import { LoginPage } from "@/pages/login";
import { Dashboard } from "@/pages/dashboard";
import { usePressMotion } from "@/lib/motion";

function ProtectedDashboard() {
  const { apiKey, isValid, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Loading">
        <img src="/mattr.svg" alt="" className="size-10 animate-pulse rounded-xl" />
      </div>
    );
  }
  if (!apiKey || isValid !== true) return <Navigate to="/login" replace />;
  return <Dashboard />;
}

export default function App() {
  usePressMotion();
  return (
    <BrowserRouter>
      <AuthProvider>
        <TooltipProvider delayDuration={300}>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/*" element={<ProtectedDashboard />} />
            </Routes>
          </ToastProvider>
        </TooltipProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
