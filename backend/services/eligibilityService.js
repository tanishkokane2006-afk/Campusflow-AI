const normalize = (value) => String(value || "").trim().toLowerCase();

const normalizeList = (list) => {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const result = [];
    for (const item of list) {
        const cleaned = String(item || "").trim();
        const key = cleaned.toLowerCase();
        if (cleaned && !seen.has(key)) {
            seen.add(key);
            result.push(cleaned);
        }
    }
    return result;
};

/**
 * Single source of truth for placement drive eligibility.
 * Used by both GET /api/eligibility/:jobId and POST /api/applications.
 */
const evaluateEligibility = (student, job, options = {}) => {
    const now = options.now instanceof Date ? options.now : new Date();
    const reasons = [];

    // 1. Drive open/closed check
    const driveStatus = job.status || "open";
    const driveOpenPassed = driveStatus === "open";
    if (!driveOpenPassed) {
        reasons.push("This placement drive is closed and no longer accepting applications.");
    }

    // 2. Application deadline check
    const deadlineDate = new Date(job.deadline);
    const deadlineValid = !Number.isNaN(deadlineDate.getTime());
    const deadlinePassed = deadlineValid && deadlineDate.getTime() >= now.getTime();
    if (!deadlineValid) {
        reasons.push("Placement drive deadline is invalid.");
    } else if (!deadlinePassed) {
        reasons.push(`Application deadline passed on ${deadlineDate.toISOString().split("T")[0]}.`);
    }

    // 3. Placement status check
    const currentPlacementStatus = student.placementStatus || "Not Placed";
    const allowPlacedStudents = Boolean(job.allowPlacedStudents);
    const placementPassed = allowPlacedStudents || currentPlacementStatus !== "Placed";
    if (!placementPassed) {
        reasons.push("Already placed students are not eligible to apply for this drive.");
    }

    // 4. CGPA check (plus optional verification requirement)
    const studentCgpa = typeof student.cgpa === "number" ? student.cgpa : null;
    const requiredCgpa = typeof job.minimumCGPA === "number" ? job.minimumCGPA : 0;
    const cgpaValuePassed =
        studentCgpa !== null && studentCgpa >= 0 && studentCgpa <= 10 && studentCgpa >= requiredCgpa;
    const requireVerifiedCGPA = Boolean(job.requireVerifiedCGPA);
    const cgpaVerified = Boolean(student.cgpaVerified);
    const cgpaPassed = cgpaValuePassed && (!requireVerifiedCGPA || cgpaVerified);

    if (studentCgpa === null) {
        reasons.push("Your CGPA is missing from your profile. Update your profile before applying.");
    } else if (studentCgpa < requiredCgpa) {
        reasons.push(`Minimum CGPA required is ${requiredCgpa} (your CGPA is ${studentCgpa}).`);
    }
    if (requireVerifiedCGPA && !cgpaVerified) {
        reasons.push("Your CGPA must be verified by a placement administrator before applying.");
    }

    // 5. Branch check (case-insensitive)
    const eligibleBranches = normalizeList(job.eligibleBranches);
    const studentBranch = String(student.branch || "").trim();
    const branchPassed =
        eligibleBranches.length > 0 &&
        Boolean(studentBranch) &&
        eligibleBranches.some((branch) => normalize(branch) === normalize(studentBranch));

    if (!branchPassed) {
        reasons.push(
            `Eligible branches: ${eligibleBranches.join(", ")} (your branch is ${studentBranch || "not set"}).`
        );
    }

    // 6. Required skills check (case-insensitive)
    const requiredSkills = normalizeList(job.skills);
    const studentSkills = normalizeList(student.skills);
    const studentSkillKeys = new Set(studentSkills.map(normalize));

    const matchedSkills = requiredSkills.filter((skill) => studentSkillKeys.has(normalize(skill)));
    const missingSkills = requiredSkills.filter((skill) => !studentSkillKeys.has(normalize(skill)));
    const skillsPassed = missingSkills.length === 0;
    const skillMatchPercent =
        requiredSkills.length === 0
            ? 100
            : Math.round((matchedSkills.length / requiredSkills.length) * 100);

    if (!skillsPassed) {
        reasons.push(`Missing required skills: ${missingSkills.join(", ")}.`);
    }

    const eligible =
        driveOpenPassed &&
        deadlinePassed &&
        placementPassed &&
        cgpaPassed &&
        branchPassed &&
        skillsPassed;

    const companyName =
        job.companyId && typeof job.companyId === "object" && job.companyId.name
            ? job.companyId.name
            : null;

    return {
        eligible,
        checks: {
            driveOpen: {
                passed: driveOpenPassed,
                status: driveStatus,
            },
            deadline: {
                passed: deadlinePassed,
                deadline: deadlineValid ? deadlineDate.toISOString() : null,
            },
            placementStatus: {
                passed: placementPassed,
                current: currentPlacementStatus,
                allowPlacedStudents,
            },
            cgpa: {
                passed: cgpaPassed,
                current: studentCgpa,
                required: requiredCgpa,
                verified: cgpaVerified,
                requireVerifiedCGPA,
            },
            branch: {
                passed: branchPassed,
                current: studentBranch || null,
                eligibleBranches,
            },
            skills: {
                passed: skillsPassed,
                required: requiredSkills,
                matched: matchedSkills,
                missing: missingSkills,
                matchPercent: skillMatchPercent,
            },
        },
        student: {
            id: student._id,
            name: student.name,
            branch: studentBranch || null,
            cgpa: studentCgpa,
            cgpaVerified,
            placementStatus: currentPlacementStatus,
            skills: studentSkills,
        },
        job: {
            id: job._id,
            title: job.title,
            company: companyName,
            minimumCGPA: requiredCgpa,
            eligibleBranches,
            requiredSkills,
            deadline: deadlineValid ? deadlineDate.toISOString() : null,
            status: driveStatus,
            allowPlacedStudents,
            requireVerifiedCGPA,
        },
        reasons,
    };
};

module.exports = {
    evaluateEligibility,
};
