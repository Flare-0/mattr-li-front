import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { verifyApiKey } from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [apiKey, setApiKey] = useState(null);
  const [isValid, setIsValid] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("api_key");
    if (!stored) {
      setLoading(false);
      return;
    }
    setApiKey(stored);
    verifyApiKey(stored)
      .then(setIsValid)
      // Offline: keep the stored key and let the dashboard show its own error state.
      .catch(() => setIsValid(true))
      .finally(() => setLoading(false));
  }, []);

  // Resolves true/false for valid/invalid keys; rejects when the server is unreachable.
  const login = useCallback(async (rawKey) => {
    const key = rawKey.trim();
    const valid = await verifyApiKey(key);
    if (!valid) return false;
    localStorage.setItem("api_key", key);
    setApiKey(key);
    setIsValid(true);
    return true;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("api_key");
    setApiKey(null);
    setIsValid(null);
  }, []);

  return (
    <AuthContext.Provider value={{ apiKey, isValid, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
