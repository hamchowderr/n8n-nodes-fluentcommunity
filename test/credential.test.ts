import { describe, expect, it } from 'vitest';
import { FluentcommunityApi } from '../credentials/FluentcommunityApi.credentials';

const credential = new FluentcommunityApi();
const credentials = {
	url: 'example.com/wp-admin/',
	username: 'admin',
	password: 'test-key-000',
	urlStyle: 'pretty',
	methodOverride: false,
};

describe('FluentcommunityApi', () => {
	it('tests against a route that needs a logged-in portal user', () => {
		expect(credential.test.request).toMatchObject({
			method: 'GET',
			url: '/feeds/bookmarks',
			qs: { per_page: 1 },
		});
	});

	it('marks only the application password as secret', () => {
		const secret = credential.properties
			.filter((property) => property.typeOptions?.password)
			.map((property) => property.name);
		expect(secret).toEqual(['password']);
	});

	it('adds basic auth and builds the site URL', async () => {
		const options = await credential.authenticate(credentials, {
			url: '/feeds/bookmarks',
			method: 'GET',
		});
		expect(options.url).toBe('https://example.com/wp-json/fluent-community/v2/feeds/bookmarks');
		expect(options.auth).toEqual({ username: 'admin', password: 'test-key-000' });
	});

	it('uses rest_route on plain-permalink sites', async () => {
		const options = await credential.authenticate(
			{ ...credentials, urlStyle: 'plain' },
			{ url: '/feeds/bookmarks', method: 'GET', qs: { per_page: 1 } },
		);
		expect(options.url).toBe('https://example.com/');
		expect(options.qs).toEqual({ rest_route: '/fluent-community/v2/feeds/bookmarks', per_page: 1 });
	});
});
