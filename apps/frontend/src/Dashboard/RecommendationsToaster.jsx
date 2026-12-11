import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
// import RecommendationsToaster from "../Components/Common/Toaster";
import Toaster from "../Components/Common/Toaster";

export default function RecommendationsToaster() {
  const navigate = useNavigate();
  const location = useLocation();

  const user = useAuthStore((state) => state.user);

  // Check user permissions.
  const userRole = user?.role?.toLowerCase().replace(/_/g, " ").trim();

  const isAuthorized =
    userRole === "project manager" ||
    userRole === "pm" ||
    userRole === "admin" ||
    userRole === "administrator";

  const isAIRecommendationsPage =
    location.pathname === "/recommendations" ||
    location.pathname.startsWith("/recommendations/");

  const [showToast, setShowToast] = useState(false);

  const hasShownRef = useRef(false);

  // Show notification only to PM and Admin.
  useEffect(() => {
    if (!isAuthorized || isAIRecommendationsPage || hasShownRef.current) {
      setShowToast(false);
      return;
    }

    let dismissTimer;

    const startTimer = setTimeout(() => {
      hasShownRef.current = true;
      setShowToast(true);

      dismissTimer = setTimeout(() => {
        setShowToast(false);
      }, 5000);
    }, 5000);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(dismissTimer);
    };
  }, [isAuthorized, isAIRecommendationsPage]);

  // Navigate to AI Recommendations.
  const handleView = useCallback(() => {
    setShowToast(false);
    navigate("/recommendations");
  }, [navigate]);

  // Dismiss notification.
  const handleDismiss = useCallback(() => {
    setShowToast(false);
  }, []);

  if (!isAuthorized || !showToast || isAIRecommendationsPage) {
    return null;
  }

  return (
    <Toaster
      type="warning"
      title="AI Recommendations"
      message="New AI-powered insights are available for your projects."
      onView={handleView}
      onDismiss={handleDismiss}
      buttonLabel="View AI Recommendations"
    />
  );
}
