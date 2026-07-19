/**
 * Phase Service
 * Computes travel specificity score and selects conversation phase deterministically in JavaScript.
 * Provides phase-specific prompts for the Gemini model.
 */

// Helper to calculate travel specificity score (0 to 70)
function calculateSpecificityScore(travel = {}) {
  let score = 0;

  // Destination: +15
  if (travel.destination && travel.destination.trim() !== '') {
    score += 15;
  }

  // Trip Type: +15
  if (travel.tripType && travel.tripType.trim() !== '') {
    score += 15;
  }

  // Travel Date: +15 for exact date pattern, +10 for vague text
  if (travel.travelDate && travel.travelDate.trim() !== '') {
    const text = travel.travelDate.trim();
    // Check if exact (ISO date YYYY-MM-DD, specific date with month & day/year, or numbers)
    const isExact =
      /\b\d{4}-\d{2}-\d{2}\b/.test(text) ||
      /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(st|nd|rd|th)?,? \d{2,4}\b/i.test(text) ||
      /\b\d{1,2}(st|nd|rd|th)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{2,4}\b/i.test(text) ||
      /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(text);

    if (isExact) {
      score += 15;
    } else {
      score += 10;
    }
  }

  // Travellers: +10
  if (travel.travellers && travel.travellers.trim() !== '') {
    score += 10;
  }

  // Budget: +15
  if (travel.budget && travel.budget.trim() !== '') {
    score += 15;
  }

  return Math.min(70, score);
}

// Phase Selection Rules (Deterministic JS execution)
function determinePhase(leadDoc) {
  const travel = leadDoc.travel || {};
  const customer = leadDoc.customer || {};
  const intentHistory = leadDoc.qualification?.intentHistory || [];

  // Edge case 3: Low engagement override if last 2 turns had engagementSignal == "low"
  if (intentHistory.length >= 2) {
    const lastTwo = intentHistory.slice(-2);
    if (lastTwo.every((turn) => turn.engagementSignal === 'low')) {
      return 'LOW_ENGAGEMENT';
    }
  }

  const specificityScore = calculateSpecificityScore(travel);
  const hasName = Boolean(customer.name && customer.name.trim());
  const hasPhone = Boolean(customer.phone && customer.phone.trim());

  if (!hasName || !hasPhone) {
    if (leadDoc.contactDeclined) {
      return 'CONTACT_DECLINED';
    } else if (specificityScore >= 50) {
      return 'READY_FOR_CONTACT';
    } else if (specificityScore >= 15) {
      return 'DETAIL_GATHERING';
    } else {
      return 'DISCOVERY';
    }
  } else {
    return 'QUALIFIED';
  }
}

// System prompts tailored for each Phase
const PHASE_PROMPTS = {
  DISCOVERY: `CURRENT PHASE: DISCOVERY
Instructions: The user has provided minimal or no travel details yet. Be warm, conversational, and welcoming. Ask open-ended questions about their dream destination, the purpose of their trip, or approximate timing — whichever feels most natural based on their message. Do NOT ask for their name, phone number, or email yet.`,

  DETAIL_GATHERING: `CURRENT PHASE: DETAIL_GATHERING
Instructions: Some travel details are known. Gently fill in missing fields (such as budget, traveller count, travel dates, duration, departure city, or trip type) ONE AT A TIME. Do NOT present a rigid checklist or ask multiple questions at once. If the user gives a vague answer (e.g. "sometime next year", "springtime"), accept it gracefully as free text without pressing for exact precision. Do NOT ask for contact details (name/phone/email).`,

  READY_FOR_CONTACT: `CURRENT PHASE: READY_FOR_CONTACT
Instructions: You have gathered enough specific travel details to create a custom proposal. Naturally transition to offering personalized assistance. Frame asking for their name and phone number (or email) as a direct value-add for them (e.g. "To send you our curated travel options and exclusive itinerary packages, may I get your name and phone number?"). Do not make it sound like a form field. If contact details were already given, thank them without re-asking.`,

  CONTACT_DECLINED: `CURRENT PHASE: CONTACT_DECLINED
Instructions: The user previously declined to share contact information. Continue helping them naturally with their travel questions without nagging or repeating the request. ONLY ask for contact info once more if their intent clearly rises (e.g. they explicitly ask for custom pricing, booking confirmation, or package availability) — framed very gently and politely.`,

  QUALIFIED: `CURRENT PHASE: QUALIFIED
Instructions: Both name and phone number have been captured. Thank the user, confirm that a travel specialist will reach out to them shortly, and continue answering any follow-up travel questions they have. Continue updating extracted travel fields if they mention additional specifics (e.g. updated group size, additional destination preference).`,

  LOW_ENGAGEMENT: `CURRENT PHASE: LOW_ENGAGEMENT
Instructions: The user's responses show low engagement or short/uninterested replies. Do NOT press for details or force information gathering. Keep your reply brief, friendly, helpful, and low-pressure, leaving the door open for whenever they want to continue planning.`,
};

module.exports = {
  calculateSpecificityScore,
  determinePhase,
  PHASE_PROMPTS,
};
