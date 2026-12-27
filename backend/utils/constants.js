const BRANCHES = ["CSE", "IT", "ENTC", "ECE", "MECH", "CIVIL", "EE", "AIDS"];

const APPLICATION_STATUSES = [
    "Applied",
    "Shortlisted",
    "Interview",
    "Selected",
    "Rejected",
];

const ALLOWED_STATUS_TRANSITIONS = {
    Applied: ["Shortlisted", "Rejected"],
    Shortlisted: ["Interview", "Rejected"],
    Interview: ["Selected", "Rejected"],
    Selected: [],
    Rejected: [],
};

const getAllowedNextStatuses = (currentStatus) => {
    return ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
};

const canTransitionStatus = (currentStatus, nextStatus) => {
    if (currentStatus === nextStatus) return false;
    return getAllowedNextStatuses(currentStatus).includes(nextStatus);
};

module.exports = {
    BRANCHES,
    APPLICATION_STATUSES,
    ALLOWED_STATUS_TRANSITIONS,
    getAllowedNextStatuses,
    canTransitionStatus,
};
