import type { INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { commentOperations } from '../nodes/Fluentcommunity/resources/comment';
import { postOperations } from '../nodes/Fluentcommunity/resources/post';
import { context } from './helpers';

const option = (ops: { options?: unknown }, value: string) =>
	(ops.options as INodePropertyOptions[]).find((o) => o.value === value)!;

async function bodyOf(ops: { options?: unknown }, value: string) {
	const { ctx } = context({});
	const preSend = option(ops, value).routing!.send!.preSend!.slice(1);
	let request = { url: '', body: {} };
	for (const step of preSend) request = (await step.call(ctx, request)) as typeof request;
	return request.body;
}

describe('reactions', () => {
	it('removes a post reaction with remove=true on the documented react route', async () => {
		expect(option(postOperations, 'removeReaction').routing!.request!.url).toBe('/feeds/{postId}/react');
		expect(await bodyOf(postOperations, 'removeReaction')).toEqual({ remove: true });
		expect(await bodyOf(postOperations, 'addReaction')).toEqual({});
	});

	it('toggles a comment like with state true or false', async () => {
		expect(await bodyOf(commentOperations, 'addReaction')).toEqual({ state: true });
		expect(await bodyOf(commentOperations, 'removeReaction')).toEqual({ state: false });
	});
});
