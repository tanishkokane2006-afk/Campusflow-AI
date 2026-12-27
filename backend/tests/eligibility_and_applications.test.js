const request = require("supertest");
const createApp = require("../app");
const Application = require("../models/Application");
const User = require("../models/User");
const { setEmailSender } = require("../services/emailService");
const { connectTestDB, clearTestDB, closeTestDB } = require("./setup");
const { createUserWithToken, createCompany, createJob } = require("./helpers");

let app;
let sendMailMock;

beforeAll(async () => {
    await connectTestDB();
    app = createApp();
    sendMailMock = jest.fn().mockResolvedValue({ sent: true, id: "email-123" });
    setEmailSender(sendMailMock);
});

afterEach(async () => {
    if (sendMailMock) sendMailMock.mockClear();
    await clearTestDB();
});

afterAll(async () => {
    setEmailSender(null);
    await closeTestDB();
});

describe("Eligibility Service, Duplicate Index & Application Workflow", () => {
    test("Eligible student passes both eligibility and apply endpoints; duplicate is rejected (409)", async () => {
        const { user: student, token } = await createUserWithToken({
            branch: "CSE",
            cgpa: 8.5,
            skills: ["react", "node.js", "sql"],
        });
        const company = await createCompany();
        const job = await createJob(company._id, {
            minimumCGPA: 7.5,
            eligibleBranches: ["CSE", "IT"],
            skills: ["React", "Node.js"], // tests case-insensitive match
        });

        const check = await request(app)
            .get(`/api/eligibility/${job._id}`)
            .set("Authorization", `Bearer ${token}`);
        expect(check.status).toBe(200);
        expect(check.body.eligible).toBe(true);
        expect(check.body.checks.skills.matchPercent).toBe(100);

        const apply = await request(app)
            .post("/api/applications")
            .set("Authorization", `Bearer ${token}`)
            .send({ jobId: job._id.toString() });
        expect(apply.status).toBe(201);

        const duplicate = await request(app)
            .post("/api/applications")
            .set("Authorization", `Bearer ${token}`)
            .send({ jobId: job._id.toString() });
        expect(duplicate.status).toBe(409);

        // Verify unique compound index enforces uniqueness even directly in DB
        await expect(
            Application.create({ studentId: student._id, jobId: job._id })
        ).rejects.toMatchObject({ code: 11000 });
    });

    test("Blocks student with CGPA below minimum", async () => {
        const { token } = await createUserWithToken({ cgpa: 6.4 });
        const company = await createCompany();
        const job = await createJob(company._id, { minimumCGPA: 7.0 });

        const check = await request(app)
            .get(`/api/eligibility/${job._id}`)
            .set("Authorization", `Bearer ${token}`);
        expect(check.body.eligible).toBe(false);
        expect(check.body.checks.cgpa.passed).toBe(false);

        const apply = await request(app)
            .post("/api/applications")
            .set("Authorization", `Bearer ${token}`)
            .send({ jobId: job._id.toString() });
        expect(apply.status).toBe(400);
    });

    test("Blocks student with unverified CGPA when drive requires verification", async () => {
        const { token } = await createUserWithToken({ cgpa: 9.0, cgpaVerified: false });
        const company = await createCompany();
        const job = await createJob(company._id, { requireVerifiedCGPA: true });

        const check = await request(app)
            .get(`/api/eligibility/${job._id}`)
            .set("Authorization", `Bearer ${token}`);
        expect(check.body.eligible).toBe(false);
        expect(check.body.checks.cgpa.passed).toBe(false);
    });

    test("Blocks student from ineligible branch", async () => {
        const { token } = await createUserWithToken({ branch: "MECH" });
        const company = await createCompany();
        const job = await createJob(company._id, { eligibleBranches: ["CSE", "IT"] });

        const check = await request(app)
            .get(`/api/eligibility/${job._id}`)
            .set("Authorization", `Bearer ${token}`);
        expect(check.body.eligible).toBe(false);
        expect(check.body.checks.branch.passed).toBe(false);
    });

    test("Blocks student missing required skills", async () => {
        const { token } = await createUserWithToken({ skills: ["React"] });
        const company = await createCompany();
        const job = await createJob(company._id, { skills: ["React", "Docker"] });

        const check = await request(app)
            .get(`/api/eligibility/${job._id}`)
            .set("Authorization", `Bearer ${token}`);
        expect(check.body.eligible).toBe(false);
        expect(check.body.checks.skills.passed).toBe(false);
        expect(check.body.checks.skills.missing).toEqual(["Docker"]);

        const apply = await request(app)
            .post("/api/applications")
            .set("Authorization", `Bearer ${token}`)
            .send({ jobId: job._id.toString() });
        expect(apply.status).toBe(400);
    });

    test("Blocks already placed student unless drive allows placed students", async () => {
        const { token } = await createUserWithToken({ placementStatus: "Placed" });
        const company = await createCompany();
        const restrictedJob = await createJob(company._id, { allowPlacedStudents: false });
        const openToAllJob = await createJob(company._id, { allowPlacedStudents: true });

        const restrictedCheck = await request(app)
            .get(`/api/eligibility/${restrictedJob._id}`)
            .set("Authorization", `Bearer ${token}`);
        expect(restrictedCheck.body.eligible).toBe(false);
        expect(restrictedCheck.body.checks.placementStatus.passed).toBe(false);

        const openCheck = await request(app)
            .get(`/api/eligibility/${openToAllJob._id}`)
            .set("Authorization", `Bearer ${token}`);
        expect(openCheck.body.eligible).toBe(true);
    });

    test("Blocks expired deadline and closed drives", async () => {
        const { token } = await createUserWithToken();
        const company = await createCompany();
        const expiredJob = await createJob(company._id, {
            deadline: new Date(Date.now() - 24 * 60 * 60 * 1000),
        });
        const closedJob = await createJob(company._id, { status: "closed" });

        const expiredRes = await request(app)
            .post("/api/applications")
            .set("Authorization", `Bearer ${token}`)
            .send({ jobId: expiredJob._id.toString() });
        expect(expiredRes.status).toBe(400);

        const closedRes = await request(app)
            .post("/api/applications")
            .set("Authorization", `Bearer ${token}`)
            .send({ jobId: closedJob._id.toString() });
        expect(closedRes.status).toBe(400);
    });

    test("Enforces allowed status transitions, sends email, and marks student Placed on Selected", async () => {
        const { user: student, token: studentToken } = await createUserWithToken();
        const { token: adminToken } = await createUserWithToken({ role: "admin" });
        const company = await createCompany({ name: "Orbit Systems" });
        const job = await createJob(company._id);

        const applyRes = await request(app)
            .post("/api/applications")
            .set("Authorization", `Bearer ${studentToken}`)
            .send({ jobId: job._id.toString() });
        const appId = applyRes.body.application._id;

        // Invalid jump: Applied -> Selected
        const invalidJump = await request(app)
            .put(`/api/applications/${appId}/status`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ status: "Selected" });
        expect(invalidJump.status).toBe(400);

        // Valid chain: Applied -> Shortlisted -> Interview -> Selected
        const s1 = await request(app)
            .put(`/api/applications/${appId}/status`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ status: "Shortlisted" });
        expect(s1.status).toBe(200);
        expect(s1.body.emailNotification.sent).toBe(true);

        const s2 = await request(app)
            .put(`/api/applications/${appId}/status`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ status: "Interview" });
        expect(s2.status).toBe(200);

        const s3 = await request(app)
            .put(`/api/applications/${appId}/status`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ status: "Selected" });
        expect(s3.status).toBe(200);
        expect(sendMailMock).toHaveBeenCalledTimes(3);

        // Student placement status updated to Placed
        const updatedStudent = await User.findById(student._id);
        expect(updatedStudent.placementStatus).toBe("Placed");

        // Terminal status cannot transition again
        const afterSelected = await request(app)
            .put(`/api/applications/${appId}/status`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ status: "Rejected" });
        expect(afterSelected.status).toBe(400);
    });

    test("Jobs listing supports search and pagination", async () => {
        const { token } = await createUserWithToken();
        const company = await createCompany({ name: "CloudNine" });
        await createJob(company._id, {
            title: "Frontend Engineer",
            description: "Build accessible React interfaces and design systems.",
        });
        await createJob(company._id, {
            title: "Backend Engineer",
            description: "Build resilient Node.js microservices and APIs.",
        });
        await createJob(company._id, {
            title: "Data Engineer",
            description: "Build ETL pipelines and analytics warehouses.",
        });

        const page1 = await request(app)
            .get("/api/jobs?page=1&limit=2")
            .set("Authorization", `Bearer ${token}`);
        expect(page1.status).toBe(200);
        expect(page1.body.data).toHaveLength(2);
        expect(page1.body.pagination.total).toBe(3);
        expect(page1.body.pagination.totalPages).toBe(2);

        const search = await request(app)
            .get("/api/jobs?search=Backend")
            .set("Authorization", `Bearer ${token}`);
        expect(search.status).toBe(200);
        expect(search.body.data).toHaveLength(1);
        expect(search.body.data[0].title).toBe("Backend Engineer");
    });
});
