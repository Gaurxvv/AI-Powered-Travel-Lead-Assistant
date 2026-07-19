/**
 * Scoring Service
 * Computes leadScore, confidence level, and lead qualification status deterministically in JS.
 */
const { calculateSpecificityScore } = require('./phaseService');

function computeScoring(leadDoc, intentSubScore = 0) {
  const travel = leadDoc.travel || {};
  const customer = leadDoc.customer || {};

  // 1. Calculate Specificity Score (0-70)
  const specificityScore = calculateSpecificityScore(travel);

  // 2. Contact Bonus: 20 if both name and phone present, else 0
  const hasName = Boolean(customer.name && customer.name.trim());
  const hasPhone = Boolean(customer.phone && customer.phone.trim());
  const contactBonus = hasName && hasPhone ? 20 : 0;

  // 3. Lead Score: min(100, specificityScore + intentSubScore + contactBonus)
  // Clamp intentSubScore to 0-30 range
  const validIntentSubScore = Math.max(0, Math.min(30, Number(intentSubScore) || 0));
  const leadScore = Math.min(100, specificityScore + validIntentSubScore + contactBonus);

  // 4. Count non-null travel fields for Confidence Level
  // Tracked fields: destination, travelDate, travellers, budget, tripType, duration
  const relevantTravelFields = [
    travel.destination,
    travel.travelDate,
    travel.travellers,
    travel.budget,
    travel.tripType,
    travel.duration,
  ];

  const filledCount = relevantTravelFields.filter(
    (field) => field !== null && field !== undefined && String(field).trim() !== ''
  ).length;

  // Confidence Rules
  // High: phone present AND filledCount >= 3
  // Medium: (phone present AND filledCount < 3) OR (no phone AND filledCount >= 3)
  // Low: otherwise
  let confidence = 'Low';
  if (hasPhone && filledCount >= 3) {
    confidence = 'High';
  } else if ((hasPhone && filledCount < 3) || (!hasPhone && filledCount >= 3)) {
    confidence = 'Medium';
  } else {
    confidence = 'Low';
  }

  // 5. Qualification Status
  // status is "qualified" once leadScore >= 70 AND both name & phone present
  let status = leadDoc.status || 'active';
  if (leadScore >= 70 && hasName && hasPhone) {
    status = 'qualified';
  } else if (status !== 'abandoned') {
    status = 'active';
  }

  return {
    specificityScore,
    intentSubScore: validIntentSubScore,
    contactBonus,
    leadScore,
    filledCount,
    confidence,
    status,
  };
}

module.exports = {
  computeScoring,
};
