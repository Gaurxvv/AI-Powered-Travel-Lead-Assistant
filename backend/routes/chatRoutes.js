const express = require('express');
const router = express.Router();
const Lead = require('../models/Lead');
const { determinePhase } = require('../services/phaseService');
const { computeScoring } = require('../services/scoringService');
const { callGeminiTurn } = require('../services/geminiService');

// Helper to check if user message indicates refusing to share contact details
function isContactDeclineMessage(message, currentPhase) {
  if (!message) return false;
  const msgLower = message.toLowerCase().trim();

  // Explicit decline patterns
  const declinePatterns = [
    /\b(don'?t|won'?t|not|no|refuse|private|privacy)\b.*\b(phone|number|contact|email|call)\b/i,
    /\b(prefer not|rather not|don't want to|no thanks|skip|pass|keep it private)\b/i,
    /^(no|nah|nope|never mind|no phone|no contact)$/i,
  ];

  if (declinePatterns.some((pattern) => pattern.test(msgLower))) {
    return true;
  }

  // If we asked for contact in READY_FOR_CONTACT phase and user responded with rejection
  if (currentPhase === 'READY_FOR_CONTACT' && (msgLower === 'no' || msgLower === 'nah' || msgLower.includes("don't have"))) {
    return true;
  }

  return false;
}

// POST /api/chat
router.post('/chat', async (req, res) => {
  try {
    const { conversationId, message } = req.body;

    if (!conversationId || !message || typeof conversationId !== 'string' || typeof message !== 'string') {
      return res.status(400).json({ error: 'conversationId and message are required and must be strings.' });
    }

    // Sanitize conversationId to prevent NoSQL operator injection
    const cleanConvId = String(conversationId).trim();

    // 1. Load or initialize lead document from MongoDB
    let lead = await Lead.findOne({ conversationId: cleanConvId });
    if (!lead) {
      lead = new Lead({
        conversationId: cleanConvId,
        customer: {},
        travel: {},
        qualification: { intentHistory: [] },
        history: [],
      });
    }

    // Check if user is declining contact info
    const currentPhaseBefore = determinePhase(lead);
    if (isContactDeclineMessage(message, currentPhaseBefore)) {
      lead.contactDeclined = true;
    }

    // 2. Determine current phase in JS deterministically
    let phase = determinePhase(lead);

    // Pre-check for consecutive low engagement to eliminate 1-turn prompt lag
    const intentHistory = lead.qualification?.intentHistory || [];
    const lastTurnWasLow = intentHistory.length > 0 && intentHistory[intentHistory.length - 1]?.engagementSignal === 'low';
    const isCurrentMsgShortOrLow = message.trim().length <= 5 || ['k', 'meh', 'whatever', 'no', 'idk', 'ok', 'nope', 'nah'].includes(message.trim().toLowerCase());

    if (lastTurnWasLow && isCurrentMsgShortOrLow) {
      phase = 'LOW_ENGAGEMENT';
    }

    lead.phase = phase;

    // Build lead state snapshot for Gemini prompt
    const currentLeadState = {
      customer: lead.customer,
      travel: lead.travel,
      status: lead.status,
      contactDeclined: lead.contactDeclined,
    };

    // Extract recent conversation history (last 10 turns)
    const recentHistory = lead.history.slice(-10);

    // 3. Call Gemini with structured output schema
    const geminiOutput = await callGeminiTurn({
      phase,
      currentLeadState,
      conversationHistory: recentHistory,
      userMessage: message,
    });

    const { reply, extractedFields, intentSubScore, intentReason, engagementSignal } = geminiOutput;

    // 4. Merge extractedFields into stored lead state — ONLY overwrite if non-null
    if (extractedFields) {
      const travelFields = [
        'destination',
        'departureCity',
        'travelDate',
        'travellers',
        'budget',
        'duration',
        'tripType',
        'specialRequirements',
      ];
      travelFields.forEach((field) => {
        const val = extractedFields[field];
        if (val !== null && val !== undefined && String(val).trim() !== '' && String(val).toLowerCase() !== 'null') {
          lead.travel[field] = String(val).trim();
        }
      });

      const customerFields = ['name', 'phone', 'email'];
      customerFields.forEach((field) => {
        const val = extractedFields[field];
        if (val !== null && val !== undefined && String(val).trim() !== '' && String(val).toLowerCase() !== 'null') {
          lead.customer[field] = String(val).trim();
        }
      });
    }

    // 5. Compute leadScore and confidence deterministically in JS
    const scoringResult = computeScoring(lead, intentSubScore);

    lead.qualification.leadScore = scoringResult.leadScore;
    lead.qualification.confidence = scoringResult.confidence;
    lead.qualification.reason = intentReason || 'Score calculated based on travel specificity & intent';
    lead.qualification.summary = `Filled: ${scoringResult.filledCount}/6 travel fields. Specificity: ${scoringResult.specificityScore}, Intent: ${scoringResult.intentSubScore}, Bonus: ${scoringResult.contactBonus}`;
    lead.status = scoringResult.status;

    // Append to intent history
    lead.qualification.intentHistory.push({
      turn: Math.floor(lead.history.length / 2) + 1,
      intentSubScore: scoringResult.intentSubScore,
      engagementSignal: engagementSignal || 'normal',
      intentReason: intentReason || '',
      timestamp: new Date(),
    });

    // Save dialogue turns
    lead.history.push({ role: 'user', content: message, timestamp: new Date() });
    lead.history.push({ role: 'assistant', content: reply, timestamp: new Date() });

    // Update phase once more based on updated fields/contact
    lead.phase = determinePhase(lead);

    // 6. Save MongoDB document (upsert)
    await lead.save();

    // 7. Return reply & full lead state to frontend
    return res.json({
      reply,
      leadState: lead,
      phase: lead.phase,
      debug: {
        specificityScore: scoringResult.specificityScore,
        intentSubScore: scoringResult.intentSubScore,
        contactBonus: scoringResult.contactBonus,
        filledCount: scoringResult.filledCount,
        confidence: scoringResult.confidence,
        engagementSignal,
      },
    });
  } catch (error) {
    console.error('Error in POST /api/chat:', error);
    return res.status(500).json({
      error: 'An error occurred processing your message.',
      details: error.message,
    });
  }
});

// GET /api/leads/:conversationId
router.get('/leads/:conversationId', async (req, res) => {
  try {
    const cleanConvId = String(req.params.conversationId).trim();
    const lead = await Lead.findOne({ conversationId: cleanConvId });
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found.' });
    }
    res.json(lead);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/leads (List all leads)
router.get('/leads', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const adminToken = process.env.ADMIN_SECRET_TOKEN;

    // Enforce admin auth if configured in env
    if (adminToken && (!authHeader || authHeader !== `Bearer ${adminToken}`)) {
      return res.status(401).json({ error: 'Unauthorized administrative access.' });
    }

    const leads = await Lead.find().sort({ updatedAt: -1 }).limit(50);
    res.json(leads);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/chat/:conversationId (Reset conversation)
router.delete('/chat/:conversationId', async (req, res) => {
  try {
    const cleanConvId = String(req.params.conversationId).trim();
    await Lead.deleteOne({ conversationId: cleanConvId });
    res.json({ message: 'Conversation reset successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
