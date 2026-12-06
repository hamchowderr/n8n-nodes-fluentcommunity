import type { INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { activityOperations } from '../nodes/Fluentcommunity/resources/activity';
import { communityOperations } from '../nodes/Fluentcommunity/resources/community';
import { confirmNewPassword, memberOperations } from '../nodes/Fluentcommunity/resources/member';
import { notificationOperations } from '../nodes/Fluentcommunity/resources/notification';
import { context } from './helpers';

const option = (ops: { options?: unknown }, value: string) =>
	(ops.options as INodePropertyOptions[]).find((o) => o.value === value)!;
const route = (ops: { options?: unknown }, value: string) => {
	const request = option(ops, value).routing!.request!;
	return `${String(request.method)} ${String(request.url)}`;
};

describe('member, notification, activity and search extras', () => {
	it.each([
		['changePassword', 'POST /profile/{username}/change-password'],
		['deactivate', 'PUT /profile/{username}'],
		['getComments', 'GET /profile/{username}/comments'],
		['getContentSummary', 'GET /members/{userId}/content-summary'],
		['getCourses', 'GET /profile/{username}/courses'],
		['getMemberships', 'GET /profile/{username}/memberships'],
		['getNotificationPreferences', 'GET /profile/{username}/notification-preferences'],
		['getSpaces', 'GET /profile/{username}/spaces'],
		['purgeContent', 'POST /members/{userId}/purge-content'],
		['reconfirmEmail', 'POST /profile/{username}/reconfirm-email'],
		['saveModerationNote', 'POST /members/{userId}/moderation-note'],
		['updateImages', 'PUT /profile/{username}'],
		['updateModeration', 'POST /members/{userId}/quick-actions'],
		['updateNotificationPreferences', 'POST /profile/{username}/notification-preferences'],
		['updateProfile', 'POST /profile/{username}'],
	])('member %s calls %s', (value, expected) => {
		expect(route(memberOperations, value)).toBe(expected);
	});

	it('sends the new password twice and deactivates with data.status', async () => {
		const { ctx } = context({});
		const request = await confirmNewPassword.call(ctx, {
			url: '',
			body: { data: { current_password: 'old', new_password: 'new-pass-1' } },
		});
		expect(request.body).toEqual({
			data: { current_password: 'old', new_password: 'new-pass-1', confirm_password: 'new-pass-1' },
		});
		const deactivate = option(memberOperations, 'deactivate').routing!.send!.preSend!.slice(1);
		let body = { url: '', body: {} };
		for (const step of deactivate) body = (await step.call(ctx, body)) as typeof body;
		expect(body.body).toEqual({ data: { status: 'deactivated' } });
	});

	it.each([
		['getUnread', 'GET /notifications/unread'],
		['markPostRead', 'POST /notifications/mark-read/{postId}/by-feed-id'],
		['markThreadRead', 'POST /notifications/mark-read/{notificationId}'],
	])('notification %s calls %s', (value, expected) => {
		expect(route(notificationOperations, value)).toBe(expected);
	});

	it('lists activity and searches the community', () => {
		expect(route(activityOperations, 'getAll')).toBe('GET /activities');
		expect(route(communityOperations, 'search')).toBe('GET /search');
	});
});
