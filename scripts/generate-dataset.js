require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const CATEGORIES = [
  'Technical Support',
  'Billing & Payments',
  'Account Access & Security',
  'Feature Request',
  'General Inquiry'
];

const PER_CATEGORY = parseInt(process.argv[2] || '50', 10);

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({
  model: process.env.CLASSIFIER_MODEL || 'gemini-1.5-flash'
});

async function generateForCategory(category, count) {
  const prompt = `Generate ${count} realistic customer support tickets for the category "${category}".

Each ticket must have a "title" (short, 5-10 words) and "description" (2-4 sentences, realistic customer voice, varied tone and phrasing, some short and blunt, some long and detailed).

Return ONLY a JSON array, no markdown, no commentary, in this exact shape:
[
  { "title": "...", "description": "..." }
]`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().trim();
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/, '').trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    console.error(`[-] Failed to parse response for ${category}:`, err.message);
    console.error('Raw response:', text.substring(0, 300));
    return [];
  }

  return parsed;
}

async function main() {
  const existingPath = path.join(__dirname, '../data/test-tickets.json');
  const existing = JSON.parse(fs.readFileSync(existingPath, 'utf8'));

  const BATCH_SIZE = 40;
  const numBatches = Math.ceil(PER_CATEGORY / BATCH_SIZE);

  let nextId = existing.length + 1;
  const generated = [...existing];

  for (const category of CATEGORIES) {
    console.log(`[*] Generating ${PER_CATEGORY} tickets for "${category}" in ${numBatches} batches of ~${BATCH_SIZE}...`);

    for (let b = 0; b < numBatches; b++) {
      const remaining = PER_CATEGORY - (b * BATCH_SIZE);
      const thisBatchSize = Math.min(BATCH_SIZE, remaining);
      if (thisBatchSize <= 0) break;

      console.log(`    [*] Batch ${b + 1}/${numBatches} (${thisBatchSize} tickets)...`);
      const tickets = await generateForCategory(category, thisBatchSize);

      for (const t of tickets) {
        generated.push({
          id: `test_${String(nextId).padStart(4, '0')}`,
          title: t.title,
          description: t.description,
          expectedCategory: category
        });
        nextId++;
      }

      console.log(`        [OK] Got ${tickets.length}. Total so far: ${generated.length}`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  fs.writeFileSync(existingPath, JSON.stringify(generated, null, 2));
  console.log(`\n[+] Wrote ${generated.length} total tickets to data/test-tickets.json`);
}

main().catch(err => {
  console.error('[!] Fatal error:', err);
  process.exit(1);
});
