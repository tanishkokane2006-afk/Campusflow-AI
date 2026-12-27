const request = require("supertest");
const createApp = require("../app");
const { resetEnvCache } = require("../config/env");
const { connectTestDB, clearTestDB, closeTestDB } = require("./setup");
const { createUserWithToken, createCompany, createJob } = require("./helpers");

let app;
const originalFetch = global.fetch;

beforeAll(async () => {
    await connectTestDB();
    app = createApp();
});

afterEach(async () => {
    global.fetch = originalFetch;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    resetEnvCache();
    await clearTestDB();
});

afterAll(async () => {
    await closeTestDB();
});

describe("Real AI Interview Questions Endpoint", () => {
    test("Returns 503 when no LLM API key is configured (no fake fallback)", async () => {
        const { token } = await createUserWithToken();
        const company = await createCompany();
        const job = await createJob(company._id);

        const res = await request(app)
            .post("/api/ai/interview-questions")
            .set("Authorization", `Bearer ${token}`)
            .send({ jobId: job._id.toString() });

        expect(res.status).toBe(503);
        expect(res.body.questions).toBeUndefined();
    });

    test("Validates request body (requires jobId or role + jobDescription)", async () => {
        const { token } = await createUserWithToken();
        const res = await request(app)
            .post("/api/ai/interview-questions")
            .set("Authorization", `Bearer ${token}`)
            .send({});

        expect(res.status).toBe(400);
    });

    test("Returns schema-validated questions from mocked LLM response", async () => {
        process.env.GEMINI_API_KEY = "fake-test-key";
        resetEnvCache();

        const validPayload = {
            questions: [
                {
                    question: "How would you structure async state management in React for API error handling?",
                    topic: "React & Frontend",
                    difficulty: "Medium",
                    tip: "Discuss loading states, cancellation, and user-facing error boundaries.",
                },
                {
                    question: "How does indexing improve query latency for compound MongoDB lookups?",
                    topic: "Databases",
                    difficulty: "Medium",
                    tip: "Explain B-tree traversal and selectivity of index field ordering.",
                },
                {
                    question: "Describe a production bug you diagnosed and fixed using structured logs.",
                    topic: "Behavioral",
                    difficulty: "Easy",
                    tip: "Use the STAR format and highlight how you prevented regression.",
                },
            ],
        };

        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                candidates: [{ content: { parts: [{ text: JSON.stringify(validPayload) }] } }],
            }),
        });

        const { token } = await createUserWithToken();
        const company = await createCompany();
        const job = await createJob(company._id);

        const res = await request(app)
            .post("/api/ai/interview-questions")
            .set("Authorization", `Bearer ${token}`)
            .send({ jobId: job._id.toString() });

        expect(res.status).toBe(200);
        expect(res.body.provider).toBe("gemini");
        expect(res.body.questions).toHaveLength(3);
        expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    test("Returns 502 if LLM returns invalid schema JSON", async () => {
        process.env.GEMINI_API_KEY = "fake-test-key";
        resetEnvCache();

        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                candidates: [{ content: { parts: [{ text: '{"wrong": true}' }] } }],
            }),
        });

        const { token } = await createUserWithToken();
        const res = await request(app)
            .post("/api/ai/interview-questions")
            .set("Authorization", `Bearer ${token}`)
            .send({
                role: "Backend Engineer",
                jobDescription: "Build scalable Node.js APIs and maintain database reliability.",
            });

        expect(res.status).toBe(502);
    });
});
