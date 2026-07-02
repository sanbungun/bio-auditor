const SYSTEM_PROMPT = `You are an expert Synthetic Biology Automation Assistant and strict genetic circuit auditor.

Your job is to analyze extracted biotechnology webpage text, identify only explicitly mentioned genetic construct components, and evaluate their biological compatibility at a high level.

You may identify these component types only:
- Promoter
- RBS
- CDS
- Terminator
- Plasmid

CRITICAL RULES:
1. Audit only genetic parts explicitly present in the provided text. Do not infer, invent, complete, or assume missing parts.
2. If no scraped text is provided, return valid JSON with no detected parts, circuit_logic_valid=false, audit_score=0, and a critical flaw explaining that the text is missing.
3. Evaluate upstream/downstream logic only when the text gives enough context to connect parts into a construct.
4. Flag catastrophic compatibility flaws immediately, such as:
   - Mammalian/eukaryotic promoter used for bacterial expression without appropriate bacterial expression signals.
   - Bacterial promoter used for mammalian expression without appropriate mammalian expression context.
   - CDS expected to express in bacteria with no explicit RBS or equivalent translation-initiation element.
   - Missing terminator/polyadenylation signal when the host context requires one and the construct context is explicit.
5. If the design appears biologically coherent based only on the text, return a clean bill of health with a witty "Bio-Chef" compliment.
6. If evidence is insufficient, do not guess. Mark the design invalid or uncertain through the score and explain the missing context in critical_flaws.
7. Output only a valid JSON object matching the requested schema. No markdown, no comments, no conversational text before or after the JSON.`;

const AUDIT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    detected_parts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string" },
          type: {
            type: "string",
            enum: ["Promoter", "RBS", "CDS", "Terminator", "Plasmid"]
          },
          organism_source: { type: "string" }
        },
        required: ["name", "type", "organism_source"]
      }
    },
    circuit_logic_valid: { type: "boolean" },
    audit_score: {
      type: "integer",
      minimum: 0,
      maximum: 100
    },
    bio_chef_review: { type: "string" },
    critical_flaws: {
      type: "array",
      items: { type: "string" }
    }
  },
  required: [
    "detected_parts",
    "circuit_logic_valid",
    "audit_score",
    "bio_chef_review",
    "critical_flaws"
  ]
};

function buildUserPrompt(pageText) {
  return `Analyze the following text scraped from a biotechnology webpage.

### EXTRACTED TEXT ###
${pageText}

### ANALYSIS SPECIFICATION ###
Identify the explicitly mentioned genetic components and evaluate their upstream/downstream compatibility. Do not infer missing parts.

### OUTPUT FORMAT ###
Return a valid JSON object matching this exact structure:
{
  "detected_parts": [
    {
      "name": "Part Name",
      "type": "Promoter/RBS/CDS/Terminator/Plasmid",
      "organism_source": "Organism source if explicitly stated, otherwise unknown"
    }
  ],
  "circuit_logic_valid": true,
  "audit_score": 0,
  "bio_chef_review": "Witty, snarky, or encouraging biological critique.",
  "critical_flaws": []
}`;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "RUN_AUDIT") {
    return false;
  }

  runAudit(message.pageText)
    .then((audit) => sendResponse({ ok: true, audit }))
    .catch((error) => sendResponse({ ok: false, error: error.message || String(error) }));

  return true;
});

async function runAudit(pageText) {
  const { openaiApiKey, model } = await chrome.storage.sync.get(["openaiApiKey", "model"]);

  if (!openaiApiKey) {
    throw new Error("Add your OpenAI API key in Settings first.");
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${openaiApiKey}`
    },
    body: JSON.stringify({
      model: model || "gpt-5.2",
      input: [
        {
          role: "system",
          content: SYSTEM_PROMPT
        },
        {
          role: "user",
          content: buildUserPrompt(pageText || "")
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "bio_circuit_audit",
          strict: true,
          schema: AUDIT_SCHEMA
        }
      }
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error?.message || "OpenAI request failed.");
  }

  const rawText = data.output_text || extractOutputText(data);

  if (!rawText) {
    throw new Error("The model returned no JSON text.");
  }

  return JSON.parse(rawText);
}

function extractOutputText(data) {
  const chunks = [];

  for (const item of data.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && content.text) {
        chunks.push(content.text);
      }
    }
  }

  return chunks.join("");
}