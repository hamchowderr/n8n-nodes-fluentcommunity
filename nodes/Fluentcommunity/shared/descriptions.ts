import type { INodeProperties } from 'n8n-workflow';

/**
 * Resource locators. Each has a searchable list mode first (the default),
 * then the modes the API can address the record by. The modes are written
 * out in full, inside `modes`, so the linter sees them as locator modes.
 */

/** A space, addressed by its slug (most space routes take the slug). */
export const spaceLocator: INodeProperties = {
	displayName: 'Space',
	name: 'spaceSlug',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a space...',
			typeOptions: { searchListMethod: 'searchSpaces', searchable: true },
		},
		{
			displayName: 'By Slug',
			name: 'slug',
			type: 'string',
			placeholder: 'e.g. product-updates',
			validation: [
				{
					type: 'regex',
					properties: {
						regex: '^[A-Za-z0-9_-]+$',
						errorMessage: 'Enter the slug only: letters, numbers, dashes and underscores',
					},
				},
			],
		},
		{
			displayName: 'By URL',
			name: 'url',
			type: 'string',
			placeholder: 'e.g. https://example.com/portal/space/product-updates/home',
			validation: [
				{
					type: 'regex',
					properties: {
						regex: '^https?://.+/space/[A-Za-z0-9_-]+',
						errorMessage: 'Enter the address of a space page, e.g. .../space/product-updates/home',
					},
				},
			],
			extractValue: { type: 'regex', regex: '/space/([A-Za-z0-9_-]+)' },
		},
	],
};

export const SPACE_PRIVACY_OPTIONS = [
	{ name: 'Private', value: 'private', description: 'Anyone can find it; members see the posts' },
	{ name: 'Public', value: 'public', description: 'Anyone with portal access sees the posts' },
	{ name: 'Secret', value: 'secret', description: 'Hidden from everyone but its members' },
];

/** Fields kept by 'Simplify' for spaces: the ten most used, most used first. */
export const SPACE_SIMPLE_FIELDS = [
	'id',
	'title',
	'slug',
	'privacy',
	'type',
	'status',
	'description',
	'members_count',
	'parent_id',
	'created_at',
];
