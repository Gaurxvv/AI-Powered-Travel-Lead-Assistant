const { GoogleGenerativeAI, SchemaType } = require('@google/generative-ai');
const { PHASE_PROMPTS } = require('./phaseService');

const responseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    reply: {
      type: SchemaType.STRING,
      description: 'Natural language reply to present to the user based on phase guidelines',
    },
    extractedFields: {
      type: SchemaType.OBJECT,
      properties: {
        destination: { type: SchemaType.STRING, nullable: true },
        departureCity: { type: SchemaType.STRING, nullable: true },
        travelDate: { type: SchemaType.STRING, nullable: true },
        travellers: { type: SchemaType.STRING, nullable: true },
        budget: { type: SchemaType.STRING, nullable: true },
        duration: { type: SchemaType.STRING, nullable: true },
        tripType: { type: SchemaType.STRING, nullable: true },
        specialRequirements: { type: SchemaType.STRING, nullable: true },
        name: { type: SchemaType.STRING, nullable: true },
        phone: { type: SchemaType.STRING, nullable: true },
        email: { type: SchemaType.STRING, nullable: true },
      },
      required: [
        'destination',
        'departureCity',
        'travelDate',
        'travellers',
        'budget',
        'duration',
        'tripType',
        'specialRequirements',
        'name',
        'phone',
        'email',
      ],
    },
    intentSubScore: {
      type: SchemaType.INTEGER,
      description: 'Buying intent sub-score from 0 to 30',
    },
    intentReason: {
      type: SchemaType.STRING,
      description: 'Short reason explaining the assigned intentSubScore',
    },
    engagementSignal: {
      type: SchemaType.STRING,
      enum: ['high', 'normal', 'low'],
      description: 'User engagement level in this turn: high, normal, or low',
    },
  },
  required: [
    'reply',
    'extractedFields',
    'intentSubScore',
    'intentReason',
    'engagementSignal',
  ],
};

const BASE_INSTRUCTIONS = `
You are an expert AI Travel Assistant for a travel agency.
Your task is to conduct natural, helpful travel planning conversations while extracting structured details and evaluating buying intent.

CRITICAL RULES:
1. NEVER invent or assume field values. If a field was not explicitly mentioned, set its extractedFields value to null.
2. Accept vague date expressions ("sometime next year", "this spring") as-is into 'travelDate' as free text.
3. If user shares contact info (name, phone, email) unprompted, extract it immediately.
4. INTENT SUB-SCORE RUBRIC (0 to 30):
   - 0-10: General/browsing questions ("tell me about Japan", "what's nice to visit?").
   - 11-20: Describing a specific trip under consideration ("looking for 7 days in Bali for 2 people with $3000 budget").
   - 21-30: Active planning/booking language ("help me book", "send me custom packages", "I'm ready to plan", or unprompted contact details).
5. ENGAGEMENT SIGNAL:
   - "high": Detailed, enthusiastic answers or active questions.
   - "normal": Standard complete answers.
   - "low": Very short/one-word answers ("no", "whatever", "idk"), evasive or reluctant replies.
`;

function mockGeminiTurn({ phase, currentLeadState, userMessage }) {
  const msg = userMessage.trim();
  const msgLower = msg.toLowerCase();

  const extracted = {
    destination: null,
    departureCity: null,
    travelDate: null,
    travellers: null,
    budget: null,
    duration: null,
    tripType: null,
    specialRequirements: null,
    name: null,
    phone: null,
    email: null,
  };

  // Destination
  const destMatch = msgLower.match(/\bto (kyoto|japan|tokyo|switzerland|hawaii|bali|paris|italy|greece|london)\b/i) || msgLower.match(/\b(kyoto|japan|tokyo|switzerland|hawaii|bali|paris|italy|greece|london)\b/i);
  if (destMatch) extracted.destination = destMatch[1].charAt(0).toUpperCase() + destMatch[1].slice(1);

  // Departure city
  const depMatch = msgLower.match(/\b(from|departing|leaving) ([a-z\s]+?)(?=\b(for|in|on|with|to|$|,|\.))\b/i);
  if (depMatch) extracted.departureCity = depMatch[2].trim();

  // Travel Date
  const vagueDateMatch = msgLower.match(/\b(sometime next (summer|spring|winter|autumn|year)|next (summer|spring|winter|autumn|year))\b/i);
  const exactDateMatch = msgLower.match(/\b(october \d{4}|\d{4}-\d{2}-\d{2}|mid-october \d{4}|\d{1,2}(st|nd|rd|th)? [a-z]+ \d{4})\b/i);
  if (exactDateMatch) extracted.travelDate = exactDateMatch[1];
  else if (vagueDateMatch) extracted.travelDate = vagueDateMatch[1];

  // Travellers
  const travMatch = msgLower.match(/\b(\d+)\s*(people|travelers|travellers|persons|adults)\b/i) || msgLower.match(/\bfor (\d+)\b/i);
  if (travMatch) extracted.travellers = `${travMatch[1]} travelers`;

  // Budget
  const budgetMatch = msgLower.match(/(\$\s*\d+[\d,]*|\d+\s*dollars|\d+k\s*budget)/i);
  if (budgetMatch) extracted.budget = budgetMatch[1];

  // Duration
  const durMatch = msgLower.match(/\b(\d+)\s*(days|weeks|nights)\b/i);
  if (durMatch) extracted.duration = `${durMatch[1]} ${durMatch[2]}`;

  // Trip Type
  if (msgLower.includes('luxury')) extracted.tripType = 'Luxury';
  else if (msgLower.includes('beach') || msgLower.includes('vacation')) extracted.tripType = 'Beach & Resort';
  else if (msgLower.includes('adventure')) extracted.tripType = 'Adventure';

  // Phone
  const phoneMatch = msg.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3,4}[-.\s]?\d{4}|\b\d{3}[-.]?\d{4}\b/);
  if (phoneMatch) extracted.phone = phoneMatch[0];

  // Email
  const emailMatch = msg.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
  if (emailMatch) extracted.email = emailMatch[0];

  // Name
  const nameMatch = msgLower.match(/\bmy name is ([a-z\s]+?)(?=\b(my|,|\.|$|phone|and|number|email))\b/i) || msgLower.match(/\bi'm ([a-z\s]+?)(?=\b(my|,|\.|$|phone|and|number|email))\b/i);
  if (nameMatch) {
    const rawName = nameMatch[1].trim();
    if (!['looking', 'thinking', 'planning', 'hoping', 'interested', 'going'].some(word => rawName.includes(word))) {
      extracted.name = rawName.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
  }

  // Engagement Signal
  let engagementSignal = 'normal';
  if (msgLower.length < 4 || ['k', 'meh', 'no', 'whatever', 'idk', 'ok'].includes(msgLower.trim())) {
    engagementSignal = 'low';
  } else if (msgLower.length > 40 || extracted.phone || extracted.budget) {
    engagementSignal = 'high';
  }

  // Intent Sub Score
  let intentSubScore = 10;
  let intentReason = 'General travel inquiry';
  if (extracted.phone || extracted.email || msgLower.includes('book') || msgLower.includes('custom package')) {
    intentSubScore = 26;
    intentReason = 'User provided contact details or active booking intent';
  } else if (extracted.destination || extracted.budget || extracted.travelDate) {
    intentSubScore = 18;
    intentReason = 'User specified trip parameters under consideration';
  }

  const effectiveName = extracted.name || currentLeadState?.customer?.name;
  const effectivePhone = extracted.phone || currentLeadState?.customer?.phone;
  const isQualifiedNow = Boolean(effectiveName && effectivePhone);

  // Generate Reply
  let reply = '';
  if (isQualifiedNow || phase === 'QUALIFIED') {
    reply = `Thank you ${effectiveName || ''}! I've logged your contact and travel details. Our travel consultant will be in touch shortly with custom package options!`;
  } else if (phase === 'DISCOVERY') {
    reply = extracted.destination
      ? `${extracted.destination} is marvelous! When are you planning to travel, or how many people will be going?`
      : `I'd love to help plan your trip! Do you have a specific destination in mind or a target date?`;
  } else if (phase === 'DETAIL_GATHERING') {
    reply = `Awesome! What budget or stay length are you aiming for for this trip?`;
  } else if (phase === 'READY_FOR_CONTACT') {
    reply = `We've got great details on your trip! To send over our tailored packages, may I get your name and phone number?`;
  } else if (phase === 'CONTACT_DECLINED') {
    reply = `No problem at all! I respect your privacy. Let's continue exploring options and itineraries right here. What else would you like to know?`;
  } else if (phase === 'LOW_ENGAGEMENT') {
    reply = `No rush at all. Whenever you want to explore more options, I'll be right here.`;
  }

  return {
    reply,
    extractedFields: extracted,
    intentSubScore,
    intentReason,
    engagementSignal,
  };
}

const CANDIDATE_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];



async function callGeminiTurn({ phase, currentLeadState, conversationHistory, userMessage }) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    return mockGeminiTurn({ phase, currentLeadState, userMessage });
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const phasePrompt = PHASE_PROMPTS[phase] || PHASE_PROMPTS.DISCOVERY;

  const promptText = `
${BASE_INSTRUCTIONS}

${phasePrompt}

CURRENT KNOWN LEAD STATE (JSON):
${JSON.stringify(currentLeadState, null, 2)}

RECENT CONVERSATION HISTORY:
${conversationHistory.map((msg) => `${msg.role.toUpperCase()}: ${msg.content}`).join('\n')}

LATEST USER MESSAGE:
"${userMessage}"

Generate your response in the specified JSON format strictly adhering to the schema.
`;

  for (const modelName of CANDIDATE_MODELS) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: responseSchema,
          temperature: 0.3,
        },
      });

      const result = await model.generateContent(promptText);
      const textResponse = result.response.text();
      return JSON.parse(textResponse);
    } catch (err) {
      console.warn(`[Gemini API] Model attempt failed (${modelName}):`, err.message);
      continue;
    }
  }

  console.warn('[Gemini API] All candidate models failed or unavailable. Falling back to local mock engine.');
  return mockGeminiTurn({ phase, currentLeadState, userMessage });
}

module.exports = {
  callGeminiTurn,
};
