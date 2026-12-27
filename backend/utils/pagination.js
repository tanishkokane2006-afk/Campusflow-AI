const parsePagination = (query = {}, defaults = { page: 1, limit: 10, maxLimit: 100 }) => {
    const rawPage = Number.parseInt(query.page, 10);
    const rawLimit = Number.parseInt(query.limit, 10);

    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : defaults.page;
    const limit =
        Number.isFinite(rawLimit) && rawLimit > 0
            ? Math.min(rawLimit, defaults.maxLimit)
            : defaults.limit;
    const skip = (page - 1) * limit;

    return { page, limit, skip };
};

const buildPaginationMeta = (total, page, limit) => {
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
    };
};

const escapeRegex = (value) => {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

module.exports = {
    parsePagination,
    buildPaginationMeta,
    escapeRegex,
};
