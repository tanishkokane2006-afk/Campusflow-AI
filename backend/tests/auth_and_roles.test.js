const request = require("supertest");
const mongoose = require("mongoose");
const createApp = require("../app");
const User = require("../models/User");
const { connectTestDB, clearTestDB, closeTestDB } = require("./setup");
const { createUserWithToken, createCompany, createJob } = require("./helpers");

let app;

beforeAll(async () => {
    await connectTestDB();
    app = createApp();
});

afterEach(async () => {
    await clearTestDB();
});

afterAll(async () => {
    await closeTestDB();
});

describe("Health, Authentication, Validation & RBAC", () => {
    test("GET /health reports database connected", async () => {
        const res = await request(app).get("/health");
        expect(res.status).toBe(200);
        expect(res.body.status).toBe("ok");
        expect(res.body.database).toBe("connected");
    });

    test("POST /api/auth/register creates a student and validates CGPA 0–10", async () => {
        const badCgpa = await request(app).post("/api/auth/register").send({
            name: "Invalid Student",
            email: "bad@example.com",
            password: "password123",
            branch: "CSE",
            cgpa: 11.2,
            graduationYear: 2026,
        });
        expect(badCgpa.status).toBe(400);

        const good = await request(app).post("/api/auth/register").send({
            name: "Valid Student",
            email: "valid@example.com",
            password: "password123",
            branch: "cse",
            cgpa: 8.4,
            graduationYear: 2026,
            skills: ["React", "Node.js"],
        });
        expect(good.status).toBe(201);
        expect(good.body.user.branch).toBe("CSE");
        expect(good.body.user.cgpaVerified).toBe(false);
        expect(good.body.user.password).toBeUndefined();

        const duplicate = await request(app).post("/api/auth/register").send({
            name: "Valid Student",
            email: "valid@example.com",
            password: "password123",
            branch: "CSE",
            cgpa: 8.4,
            graduationYear: 2026,
        });
        expect(duplicate.status).toBe(409);
    });

    test("POST /api/auth/login returns JWT for valid credentials and 401 for wrong password", async () => {
        const { user, rawPassword } = await createUserWithToken({
            email: "login@example.com",
        });

        const wrong = await request(app).post("/api/auth/login").send({
            email: user.email,
            password: "wrongpassword",
        });
        expect(wrong.status).toBe(401);

        const ok = await request(app).post("/api/auth/login").send({
            email: user.email,
            password: rawPassword,
        });
        expect(ok.status).toBe(200);
        expect(ok.body.token).toBeTruthy();
        expect(ok.body.user.password).toBeUndefined();
    });

    test("Protected endpoints reject missing tokens with 401", async () => {
        const res = await request(app).get("/api/jobs");
        expect(res.status).toBe(401);
    });

    test("Students cannot access admin-only routes (RBAC)", async () => {
        const { user: student, token: studentToken } = await createUserWithToken({ role: "student" });
        const company = await createCompany();
        const job = await createJob(company._id);

        const createCompRes = await request(app)
            .post("/api/companies")
            .set("Authorization", `Bearer ${studentToken}`)
            .send({ name: "Unauthorized Corp" });
        expect(createCompRes.status).toBe(403);

        const createJobRes = await request(app)
            .post("/api/jobs")
            .set("Authorization", `Bearer ${studentToken}`)
            .send({
                companyId: company._id.toString(),
                title: "Hack Role",
                description: "Should be forbidden for student accounts.",
                location: "Remote",
                minimumCGPA: 6,
                eligibleBranches: ["CSE"],
                deadline: new Date(Date.now() + 86400000).toISOString(),
            });
        expect(createJobRes.status).toBe(403);

        const applicantsRes = await request(app)
            .get(`/api/applications/job/${job._id}`)
            .set("Authorization", `Bearer ${studentToken}`);
        expect(applicantsRes.status).toBe(403);

        const verifyRes = await request(app)
            .patch(`/api/users/${student._id}/verify-cgpa`)
            .set("Authorization", `Bearer ${studentToken}`)
            .send({ verified: true });
        expect(verifyRes.status).toBe(403);
    });

    test("Editing CGPA resets admin verification badge", async () => {
        const { user: student, token: studentToken } = await createUserWithToken({
            role: "student",
            cgpa: 7.5,
            cgpaVerified: false,
        });
        const { token: adminToken } = await createUserWithToken({ role: "admin" });

        const verify = await request(app)
            .patch(`/api/users/${student._id}/verify-cgpa`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ verified: true });
        expect(verify.status).toBe(200);
        expect(verify.body.user.cgpaVerified).toBe(true);

        const editCgpa = await request(app)
            .put("/api/users/profile")
            .set("Authorization", `Bearer ${studentToken}`)
            .send({ cgpa: 9.2 });
        expect(editCgpa.status).toBe(200);
        expect(editCgpa.body.user.cgpaVerified).toBe(false);
    });

    test("Admin can edit, close, and delete drives and companies safely", async () => {
        const { token: adminToken } = await createUserWithToken({ role: "admin" });
        const company = await createCompany({ name: "Beta Corp" });
        const job = await createJob(company._id, { title: "Junior Dev" });

        // Cannot delete company while job references it
        const blockedDelete = await request(app)
            .delete(`/api/companies/${company._id}`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(blockedDelete.status).toBe(409);

        // Edit company
        const editComp = await request(app)
            .put(`/api/companies/${company._id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ name: "Beta Corp International" });
        expect(editComp.status).toBe(200);
        expect(editComp.body.company.name).toBe("Beta Corp International");

        // Edit & close job
        const closeJob = await request(app)
            .patch(`/api/jobs/${job._id}/status`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ status: "closed" });
        expect(closeJob.status).toBe(200);
        expect(closeJob.body.job.status).toBe("closed");

        // Delete job, then company can be deleted
        const delJob = await request(app)
            .delete(`/api/jobs/${job._id}`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(delJob.status).toBe(200);

        const delComp = await request(app)
            .delete(`/api/companies/${company._id}`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(delComp.status).toBe(200);
    });

    test("PDF resumes persist in MongoDB GridFS, enforce PDF checks, delete old blobs, and respect RBAC", async () => {
        const { user: student, token: studentToken } = await createUserWithToken({ role: "student" });
        const { token: otherStudentToken } = await createUserWithToken({ role: "student" });
        const { token: adminToken } = await createUserWithToken({ role: "admin" });

        const badType = await request(app)
            .post("/api/users/profile/resume")
            .set("Authorization", `Bearer ${studentToken}`)
            .attach("resume", Buffer.from("hello text"), {
                filename: "resume.txt",
                contentType: "text/plain",
            });
        expect(badType.status).toBe(400);

        const fakePdf = await request(app)
            .post("/api/users/profile/resume")
            .set("Authorization", `Bearer ${studentToken}`)
            .attach("resume", Buffer.from("NOT_A_REAL_PDF_HEADER"), {
                filename: "fake.pdf",
                contentType: "application/pdf",
            });
        expect(fakePdf.status).toBe(400);

        const pdfV1 = Buffer.from("%PDF-1.4\n%first version\n%%EOF");
        const realPdf = await request(app)
            .post("/api/users/profile/resume")
            .set("Authorization", `Bearer ${studentToken}`)
            .attach("resume", pdfV1, {
                filename: "amit_resume_v1.pdf",
                contentType: "application/pdf",
            });
        expect(realPdf.status).toBe(200);
        expect(realPdf.body.user.resume).toBe("amit_resume_v1.pdf");
        expect(realPdf.body.user.resumeFileId).toBeUndefined();

        // Confirm stored in MongoDB GridFS bucket "resumes"
        const storedUser1 = await User.findById(student._id).select("+resumeFileId");
        expect(storedUser1.resumeFileId).toBeTruthy();
        const filesAfterV1 = await mongoose.connection.db
            .collection("resumes.files")
            .find({})
            .toArray();
        expect(filesAfterV1).toHaveLength(1);
        expect(String(filesAfterV1[0]._id)).toBe(String(storedUser1.resumeFileId));

        // Download streams exact PDF bytes for owner
        const download = await request(app)
            .get("/api/users/profile/resume")
            .set("Authorization", `Bearer ${studentToken}`)
            .buffer(true)
            .parse((res, cb) => {
                const chunks = [];
                res.on("data", (chunk) => chunks.push(chunk));
                res.on("end", () => cb(null, Buffer.concat(chunks)));
            });
        expect(download.status).toBe(200);
        expect(download.headers["content-type"]).toContain("application/pdf");
        expect(download.body.equals(pdfV1)).toBe(true);

        // Other student is forbidden; admin can download
        const forbiddenDownload = await request(app)
            .get(`/api/users/${student._id}/resume`)
            .set("Authorization", `Bearer ${otherStudentToken}`);
        expect(forbiddenDownload.status).toBe(403);

        const adminDownload = await request(app)
            .get(`/api/users/${student._id}/resume`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(adminDownload.status).toBe(200);

        // Re-uploading replaces the old GridFS file cleanly (no orphan blob)
        const pdfV2 = Buffer.from("%PDF-1.4\n%second version\n%%EOF");
        const reupload = await request(app)
            .post("/api/users/profile/resume")
            .set("Authorization", `Bearer ${studentToken}`)
            .attach("resume", pdfV2, {
                filename: "amit_resume_v2.pdf",
                contentType: "application/pdf",
            });
        expect(reupload.status).toBe(200);
        expect(reupload.body.user.resume).toBe("amit_resume_v2.pdf");

        const filesAfterV2 = await mongoose.connection.db
            .collection("resumes.files")
            .find({})
            .toArray();
        expect(filesAfterV2).toHaveLength(1);
        expect(filesAfterV2[0].filename).toBe("amit_resume_v2.pdf");
    });
});
