const identityServiceUrl = () => (process.env.IDENTITY_SERVICE_URL || 'http://localhost:3001').replace(/\/$/, '');

const identityRequest = async (path, options = {}) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
        const response = await fetch(`${identityServiceUrl()}${path}`, {
            ...options,
            signal: controller.signal,
            headers: {
                'Content-Type': 'application/json',
                'X-Internal-Service-Token': process.env.INTERNAL_SERVICE_TOKEN || '',
                ...(options.headers || {}),
            },
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const error = new Error(data.message || 'Identity Service request failed');
            error.statusCode = response.status >= 500 ? 503 : response.status;
            error.code = 'IDENTITY_SERVICE_ERROR';
            throw error;
        }
        return data;
    } finally {
        clearTimeout(timeout);
    }
};

const searchUsers = async (username) => {
    const data = await identityRequest(`/api/internal/users/search?username=${encodeURIComponent(username)}`);
    return data.users || [];
};

const listUsers = async (excludeUserId) => {
    const data = await identityRequest(`/api/internal/users?excludeUserId=${encodeURIComponent(excludeUserId)}`);
    return data.users || [];
};

const lookupUsers = async (userIds) => {
    const data = await identityRequest('/api/internal/users/lookup', {
        method: 'POST',
        body: JSON.stringify({ userIds }),
    });
    return data.users || [];
};

export { listUsers, searchUsers, lookupUsers };
