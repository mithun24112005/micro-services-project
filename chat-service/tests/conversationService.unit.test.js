import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    find: vi.fn(),
    sort: vi.fn(),
    limit: vi.fn(),
    lookupUsers: vi.fn(),
}));

vi.mock('../src/models/Conversation.js', () => ({
    default: { find: mocks.find },
}));

vi.mock('../src/services/identityClient.js', () => ({
    lookupUsers: mocks.lookupUsers,
}));

const { listConversations } = await import('../src/services/conversationService.js');

describe('conversation service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.find.mockReturnValue({ sort: mocks.sort });
        mocks.sort.mockReturnValue({ limit: mocks.limit });
        mocks.limit.mockResolvedValue([]);
    });

    it('returns an empty inbox without looking up an empty user list', async () => {
        await expect(listConversations('507f1f77bcf86cd799439011')).resolves.toEqual([]);
        expect(mocks.lookupUsers).not.toHaveBeenCalled();
    });
});
