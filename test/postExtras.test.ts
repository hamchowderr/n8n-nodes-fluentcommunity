import type { IExecuteSingleFunctions, INodePropertyOptions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';
import { commentOperations } from '../nodes/Fluentcommunity/resources/comment';
import { postOperations } from '../nodes/Fluentcommunity/resources/post';
import { idListToBody } from '../nodes/Fluentcommunity/shared/routing';
import { binaryToMultipart } from '../nodes/Fluentcommunity/shared/upload';
import { context } from './helpers';

const option = (ops: { options?: unknown }, value: string) =>
	(ops.options as INodePropertyOptions[]).find((o) => o.value === value)!;
const route = (ops: { options?: unknown }, value: string) => {
	const request = option(ops, value).routing!.request!;
	return `${String(request.method)} ${String(request.url)}`;
};

describe('post and comment extras', () => {
	it.each([
		['getBySlug', 'GET /feeds/{postSlug}/by-slug'],
		['getBookmarks', 'GET /feeds/bookmarks'],
		['getChanges', 'GET /feeds/ticker-updates'],
		['getLinkPreview', 'GET /feeds/oembed'],
		['getLiveUpdates', 'GET /feeds/ticker'],
		['getManyById', 'POST /feeds/batch'],
		['getPollVoters', 'GET /feeds/{postId}/apps/survey-voters/{optionSlug}'],
		['removeLinkPreview', 'DELETE /feeds/{postId}/media-preview'],
		['renderMarkdown', 'POST /feeds/markdown-preview'],
		['updateSettings', 'PATCH /feeds/{postId}'],
		['uploadImage', 'POST /feeds/media-upload'],
		['vote', 'POST /feeds/{postId}/apps/survey-vote'],
	])('post %s calls %s', (value, expected) => {
		expect(route(postOperations, value)).toBe(expected);
	});

	it('pins comments with PATCH', () => {
		expect(route(commentOperations, 'updateSettings')).toBe('PATCH /feeds/{postId}/comments/{commentId}');
	});

	it('turns comma-separated IDs into numbers and slugs into text', async () => {
		const { ctx } = context({ postIds: '12, 15,,31', optionSlugs: 'opt_1, opt_3' });
		const ids = await idListToBody('postIds', 'feed_ids').call(ctx, { url: '', body: {} });
		const slugs = await idListToBody('optionSlugs', 'vote_indexes', false).call(ctx, { url: '' });
		expect(ids.body).toEqual({ feed_ids: [12, 15, 31] });
		expect(slugs.body).toEqual({ vote_indexes: ['opt_1', 'opt_3'] });
	});

	it('sends the binary file as multipart/form-data', async () => {
		const { ctx } = context({ binaryPropertyName: 'data' });
		const withBinary = {
			...ctx,
			helpers: {
				...ctx.helpers,
				assertBinaryData: () => ({ fileName: 'dot.png', mimeType: 'image/png', data: '' }),
				getBinaryDataBuffer: async () => Buffer.from('PNGDATA'),
			},
		} as unknown as IExecuteSingleFunctions;
		const request = await binaryToMultipart('file').call(withBinary, {
			url: '/feeds/media-upload',
			body: { context: 'feed' },
			headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
		});
		const contentType = String(request.headers!['Content-Type']);
		expect(contentType).toMatch(/^multipart\/form-data; boundary=/);
		const text = (request.body as Buffer).toString();
		expect(text).toContain('name="context"\r\n\r\nfeed\r\n');
		expect(text).toContain('name="file"; filename="dot.png"\r\nContent-Type: image/png\r\n\r\nPNGDATA\r\n');
		expect(text.trimEnd().endsWith(`--${contentType.split('boundary=')[1]}--`)).toBe(true);
	});
});
