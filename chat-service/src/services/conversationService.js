import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import { lookupUsers } from './identityClient.js';

const appError = (statusCode, code, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.code = code;
    return error;
};

const normalizeParticipants = (participantIds) => [...new Set(participantIds.map((id) => String(id)))].sort();

const canonicalDirectKey = (firstId, secondId) => normalizeParticipants([firstId, secondId]).join(':');

const assertValidConversationId = (conversationId) => {
    if (!mongoose.isValidObjectId(conversationId)) {
        throw appError(400, 'INVALID_CONVERSATION_ID', 'Invalid conversation ID');
    }
};

const assertParticipant = (conversation, userId) => {
    if (!conversation.participants.includes(String(userId))) {
        throw appError(403, 'CONVERSATION_FORBIDDEN', 'You are not a participant in this conversation');
    }
};

const conversationDetails = async (conversation) => {
    const users = await lookupUsers(conversation.participants);
    const usersById = new Map(users.map((user) => [user.id, user]));
    return {
        id: conversation._id.toString(),
        participants: conversation.participants.map((id) => usersById.get(id) || { id, username: null }),
        nextSequence: conversation.nextSequence,
        lastMessageAt: conversation.lastMessageAt || null,
        lastMessageSequence: conversation.lastMessageSequence || null,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
    };
};

const createOrFindConversation = async ({ requesterId, participantId }) => {
    const requester = String(requesterId);
    const participant = String(participantId);
    if (!participant || requester === participant) {
        throw appError(400, 'INVALID_PARTICIPANTS', 'A conversation requires another user');
    }
    if (!mongoose.isValidObjectId(participant)) {
        throw appError(400, 'INVALID_PARTICIPANT_ID', 'Invalid participant ID');
    }

    const users = await lookupUsers([requester, participant]);
    if (users.length !== 2) {
        throw appError(404, 'PARTICIPANT_NOT_FOUND', 'Participant not found');
    }

    const directKey = canonicalDirectKey(requester, participant);
    const existing = await Conversation.findOne({ directKey });
    if (existing) return existing;

    try {
        return await Conversation.create({
            participants: normalizeParticipants([requester, participant]),
            directKey,
        });
    } catch (error) {
        if (error?.code === 11000) {
            const racedConversation = await Conversation.findOne({ directKey });
            if (racedConversation) return racedConversation;
        }
        throw error;
    }
};

const getConversationForUser = async (conversationId, userId) => {
    assertValidConversationId(conversationId);
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) throw appError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    assertParticipant(conversation, userId);
    return conversation;
};

const listConversations = async (userId) => {
    const conversations = await Conversation.find({ participants: String(userId) })
        .sort({ lastMessageAt: -1, updatedAt: -1 })
        .limit(100);
    const allParticipantIds = [...new Set(conversations.flatMap((conversation) => conversation.participants))];
    if (allParticipantIds.length === 0) return [];
    const users = await lookupUsers(allParticipantIds);
    const usersById = new Map(users.map((user) => [user.id, user]));

    return conversations.map((conversation) => ({
        id: conversation._id.toString(),
        participants: conversation.participants.map((id) => usersById.get(id) || { id, username: null }),
        nextSequence: conversation.nextSequence,
        lastMessageAt: conversation.lastMessageAt || null,
        lastMessageSequence: conversation.lastMessageSequence || null,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
    }));
};

const getSharedConversation = async (requesterId, subjectId) => {
    const requester = String(requesterId);
    const subject = String(subjectId);
    const conversation = await Conversation.findOne({
        participants: { $all: [requester, subject], $size: 2 },
    });
    if (!conversation) throw appError(403, 'PRESENCE_FORBIDDEN', 'Presence is only visible to conversation participants');
    return conversation;
};

export {
    appError,
    assertParticipant,
    assertValidConversationId,
    canonicalDirectKey,
    conversationDetails,
    createOrFindConversation,
    getConversationForUser,
    getSharedConversation,
    listConversations,
    normalizeParticipants,
};
