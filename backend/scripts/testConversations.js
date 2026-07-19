/**
 * Test script to run multi-turn conversations against backend logic and verify state transitions,
 * phase calculation, non-null field merging, scoring, and edge cases.
 */

const http = require('http');

const PORT = process.env.PORT || 5000;

function sendChatMessage(conversationId, message) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ conversationId, message });

    const options = {
      hostname: 'localhost',
      port: PORT,
      path: '/api/chat',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(new Error('Failed to parse response JSON: ' + body));
          }
        } else {
          reject(new Error(`Server returned HTTP ${res.statusCode}: ${body}`));
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.write(postData);
    req.end();
  });
}

async function runScenario(name, conversationId, turns) {
  console.log(`\n===============================================================`);
  console.log(`RUNNING SCENARIO: ${name}`);
  console.log(`Conversation ID: ${conversationId}`);
  console.log(`===============================================================\n`);

  for (let i = 0; i < turns.length; i++) {
    const userMsg = turns[i];
    console.log(`--- TURN ${i + 1} ---`);
    console.log(`USER: "${userMsg}"`);

    try {
      const res = await sendChatMessage(conversationId, userMsg);
      console.log(`ASSISTANT REPLY: "${res.reply}"`);
      console.log(`PHASE: ${res.phase}`);
      console.log(`STATUS: ${res.leadState.status}`);
      console.log(`LEAD SCORE: ${res.leadState.qualification.leadScore} (Confidence: ${res.leadState.qualification.confidence})`);
      console.log(`CONTACT DECLINED: ${res.leadState.contactDeclined}`);
      console.log(`EXTRACTED TRAVEL:`, JSON.stringify(res.leadState.travel, null, 2));
      console.log(`EXTRACTED CUSTOMER:`, JSON.stringify(res.leadState.customer, null, 2));
      console.log(`---------------------------------------------------------------\n`);
    } catch (err) {
      console.error(`Error on Turn ${i + 1}:`, err.message);
      break;
    }
  }
}

async function main() {
  console.log('Starting API Verification Script...');

  // Scenario 1: Standard Happy Path (Discovery -> Details -> Ready -> Qualified)
  await runScenario('Scenario 1: Standard Qualification Path', 'test_happy_path_' + Date.now(), [
    "Hi! I'm looking to plan a trip to Kyoto, Japan.",
    "We are planning for 7 days in October 2026, for 2 people with a budget around $4000.",
    "Sure! My name is Alex Vance, my phone number is +1-555-0199 and email is alex@example.com."
  ]);

  // Scenario 2: Vague Dates & Contact Decline Edge Case
  await runScenario('Scenario 2: Vague Travel Date & Contact Refusal', 'test_decline_vague_' + Date.now(), [
    "I want to travel to Switzerland sometime next summer.",
    "We have a budget of $6000 for 2 travellers departing from New York.",
    "I don't want to share my phone number or contact info right now, just give me ideas."
  ]);

  // Scenario 3: Unprompted Contact & Low Engagement Override
  await runScenario('Scenario 3: Unprompted Contact + Low Engagement Override', 'test_low_eng_' + Date.now(), [
    "Hi, my name is John Doe and my phone is 555-8822. I want a beach vacation in Hawaii.",
    "meh",
    "k"
  ]);

  console.log('Verification completed!');
}

if (require.main === module) {
  main();
}
