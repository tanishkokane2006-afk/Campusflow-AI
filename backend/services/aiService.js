const { z } = require("zod");
const { getEnv } = require("../config/env");
const AppError = require("../utils/AppError");

const questionItemSchema = z.object({
    question: z.string().trim().min(10).max(500),
    topic: z.string().trim().min(2).max(80),
    difficulty: z.enum(["Easy", "Medium", "Hard"]),
    tip: z.string().trim().min(5).max(400),
});

const aiQuestionsResponseSchema = z.object({
    questions: z.array(questionItemSchema).min(3).max(8),
});

const resolveProvider = (env) => {
    if (env.AI_PROVIDER === "gemini") {
        if (!env.GEMINI_API_KEY) {
            throw new AppError(
                503,
                "AI service is not configured: GEMINI_API_KEY is missing on the server."
            );
        }
        return "gemini";
    }

    if (env.AI_PROVIDER === "openai") {
        if (!env.OPENAI_API_KEY) {
            throw new AppError(
                503,
                "AI service is not configured: OPENAI_API_KEY is missing on the server."
            );
        }
        return "openai";
    }

    if (env.GEMINI_API_KEY) return "gemini";
    if (env.OPENAI_API_KEY) return "openai";

    throw new AppError(
        503,
        "AI service is not configured on the server. Add GEMINI_API_KEY or OPENAI_API_KEY to enable interview generation."
    );
};

const extractJsonPayload = (rawText) => {
    const trimmed = String(rawText || "").trim();
    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
    return JSON.parse(candidate);
};

const buildPrompt = ({ role, company, jobDescription, requiredSkills, studentSkills, studentBranch }) => {
    const reqSkillsText = requiredSkills.length > 0 ? requiredSkills.join(", ") : "Not specified";
    const stuSkillsText = studentSkills.length > 0 ? studentSkills.join(", ") : "Not specified";

    return [
        "You are a senior technical interviewer preparing a campus placement candidate.",
        "Generate exactly 5 tailored interview questions grounded directly in the job description and the student's skills.",
        "Return ONLY valid JSON matching this exact shape with no extra markdown or commentary:",
        '{ "questions": [ { "question": "...", "topic": "...", "difficulty": "Easy" | "Medium" | "Hard", "tip": "..." } ] }',
        "",
        `Role: ${role}`,
        `Company: ${company || "Recruiting Company"}`,
        `Job Description: ${jobDescription}`,
        `Required Job Skills: ${reqSkillsText}`,
        `Candidate Branch: ${studentBranch || "Not specified"}`,
        `Candidate Skills: ${stuSkillsText}`,
        "",
        "Guidelines:",
        "- Include a mix of technical depth, skill-gap probing (where required skills are missing from candidate skills), system/database thinking, and 1 behavioral question tied to the role.",
        "- Every question must be specific to the provided role, description, and skills.",
        "- Keep each tip concise (1 sentence).",
    ].join("\n");
};

const callGemini = async (env, prompt, signal) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        env.GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
                temperature: 0.5,
                responseMimeType: "application/json",
            },
        }),
    });

    if (!response.ok) {
        throw new AppError(502, `AI provider returned HTTP ${response.status}. Please try again later.`);
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
        throw new AppError(502, "AI provider returned an empty response.");
    }
    return { text, model: env.GEMINI_MODEL };
};

const callOpenAI = async (env, prompt, signal) => {
    const baseUrl = env.OPENAI_BASE_URL.replace(/\/+$/, "");
    const url = `${baseUrl}/chat/completions`;

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        signal,
        body: JSON.stringify({
            model: env.OPENAI_MODEL,
            temperature: 0.5,
            response_format: { type: "json_object" },
            messages: [
                {
                    role: "system",
                    content: "You output strictly valid JSON containing tailored technical interview questions.",
                },
                { role: "user", content: prompt },
            ],
        }),
    });

    if (!response.ok) {
        throw new AppError(502, `AI provider returned HTTP ${response.status}. Please try again later.`);
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) {
        throw new AppError(502, "AI provider returned an empty response.");
    }
    return { text, model: env.OPENAI_MODEL };
};

const generateInterviewQuestions = async (input) => {
    const env = getEnv();
    const provider = resolveProvider(env);
    const prompt = buildPrompt(input);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
        const result =
            provider === "gemini"
                ? await callGemini(env, prompt, controller.signal)
                : await callOpenAI(env, prompt, controller.signal);

        let parsedJson;
        try {
            parsedJson = extractJsonPayload(result.text);
        } catch {
            throw new AppError(502, "AI provider returned malformed JSON. Please retry.");
        }

        const validated = aiQuestionsResponseSchema.safeParse(parsedJson);
        if (!validated.success) {
            throw new AppError(
                502,
                "AI provider response failed schema validation. Please retry."
            );
        }

        return {
            provider,
            model: result.model,
            questions: validated.data.questions,
        };
    } catch (err) {
        if (err.name === "AbortError") {
            throw new AppError(504, "AI request timed out. Please try again.");
        }
        if (err instanceof AppError) {
            throw err;
        }
        throw new AppError(502, "Failed to reach the AI service. Please try again later.");
    } finally {
        clearTimeout(timeout);
    }
};

module.exports = {
    generateInterviewQuestions,
    aiQuestionsResponseSchema,
};
