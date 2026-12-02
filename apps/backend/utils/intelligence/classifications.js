export const getHealthStatus = (score) => {
  if (score >= 80) return "HEALTHY";
  if (score >= 60) return "NEEDS_ATTENTION";
  return "CRITICAL";
};

export const getRiskLevel = (score) => {
  if (score <= 30) return "LOW";
  if (score <= 70) return "MEDIUM";
  if (score <= 89) return "HIGH";
  return "CRITICAL";
};

export const getDelayRiskCategory = (score) => {
  if (score <= 49) return "LOW";
  if (score <= 69) return "MODERATE";
  if (score <= 84) return "HIGH";
  return "CRITICAL";
};