/**
 * Health Score Classification
 *
 * 80.00 - 100.00 = HEALTHY
 * 60.00 - 79.99  = NEEDS_ATTENTION
 * 0.00 - 59.99   = CRITICAL
 */
export function getHealthStatus(
  score
) {
  if (
    score === null ||
    score === undefined
  ) {
    return "INCOMPLETE";
  }

  if (score >= 80) {
    return "HEALTHY";
  }

  if (score >= 60) {
    return "NEEDS_ATTENTION";
  }

  return "CRITICAL";
}

/**
 * Risk Classification
 *
 * 0.00 - 30.00   = LOW
 * 30.01 - 70.00  = MEDIUM
 * 70.01 - 89.00  = HIGH
 * 89.01 - 100.00 = CRITICAL
 */
export function getRiskLevel(
  score
) {
  if (
    score === null ||
    score === undefined
  ) {
    return "UNAVAILABLE";
  }

  if (score <= 30) {
    return "LOW";
  }

  if (score <= 70) {
    return "MEDIUM";
  }

  if (score <= 89) {
    return "HIGH";
  }

  return "CRITICAL";
}

/**
 * Delay Risk Classification
 *
 * 0.00 - 49.00   = LOW
 * 49.01 - 69.00  = MODERATE
 * 69.01 - 84.00  = HIGH
 * 84.01 - 100.00 = CRITICAL
 */
export function getDelayRiskCategory(
  score
) {
  if (
    score === null ||
    score === undefined
  ) {
    return "UNAVAILABLE";
  }

  if (score <= 49) {
    return "LOW";
  }

  if (score <= 69) {
    return "MODERATE";
  }

  if (score <= 84) {
    return "HIGH";
  }

  return "CRITICAL";
}

/**
 * Confidence Classification
 *
 * 80.00 - 100.00 = HIGH_CONFIDENCE
 * 75.00 - 79.99  = MEDIUM_VERIFY
 * 60.00 - 74.99  = MEDIUM_RESTRICTED
 * < 60.00        = LOW_HOLD
 */
export function getConfidenceLevel(
  score
) {
  if (
    score === null ||
    score === undefined
  ) {
    return "LOW_HOLD";
  }

  if (score >= 80) {
    return "HIGH_CONFIDENCE";
  }

  if (score >= 75) {
    return "MEDIUM_VERIFY";
  }

  if (score >= 60) {
    return "MEDIUM_RESTRICTED";
  }

  return "LOW_HOLD";
}