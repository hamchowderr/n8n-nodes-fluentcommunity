import type { INodeProperties } from 'n8n-workflow';
import {
	SPACE_PRIVACY_OPTIONS,
	SPACE_SIMPLE_FIELDS,
	spaceLocator,
	SPACE_ALL_FIELDS,
} from '../../shared/descriptions';
import { getManyFields, operationRouting, simplify, outputFields } from '../../shared/routing';
import { readSpaceAfterUpdate } from './hooks';

const show = (operation: string[]) => ({ resource: ['space'], operation });

export const spaceOperations: INodeProperties = {
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: ['space'] } },
	options: [
		{
			name: 'Create',
			value: 'create',
			action: 'Create space',
			description: 'Add a new space, with you as its first admin',
			routing: operationRouting({
				method: 'POST',
				path: '/spaces',
				rootProperty: 'space',
				simplifyFields: SPACE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete space',
			description: 'Permanently remove a space with every post, comment and membership in it',
			routing: operationRouting({ method: 'DELETE', path: '/spaces/{spaceSlug}', deleted: true }),
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get space',
			description: 'Retrieve a space with its settings and your permissions in it',
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/{spaceSlug}/by-slug',
				rootProperty: 'space',
				simplifyFields: SPACE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Get Many',
			value: 'getAll',
			action: 'Get many spaces',
			description: 'List the spaces you can see',
			routing: operationRouting({
				method: 'GET',
				path: '/spaces/all-spaces',
				rootProperty: 'spaces.data',
				simplifyFields: SPACE_SIMPLE_FIELDS,
			}),
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update space',
			description: "Change a space's name, description, privacy or group",
			routing: operationRouting({
				method: 'PUT',
				path: '/spaces/{spaceSlug}/by-slug',
				postReceive: [readSpaceAfterUpdate, simplify(SPACE_SIMPLE_FIELDS)],
			}),
		},
	],
	default: 'get',
};

const bodyText = (
	displayName: string,
	name: string,
	property: string,
	placeholder: string,
	description?: string,
): INodeProperties => ({
	displayName,
	name,
	type: 'string',
	default: '',
	placeholder,
	...(description ? { description } : {}),
	routing: { send: { type: 'body', property } },
});

/** Optional space fields, under `space` (create) or `data` (update). */
function optionalSpaceFields(wrapper: 'space' | 'data', includeCore: boolean): INodeProperties[] {
	return [
		{
			...bodyText(
				'Description',
				'description',
				`${wrapper}.description`,
				'e.g. News about the product',
				'A short description shown on the space page',
			),
			typeOptions: { rows: 3 },
		},
		...(includeCore
			? [
					{
						displayName: 'Privacy',
						name: 'privacy',
						description: 'Who can find the space and see its posts',
						type: 'options' as const,
						options: SPACE_PRIVACY_OPTIONS,
						default: 'public',
						routing: { send: { type: 'body' as const, property: `${wrapper}.privacy` } },
					},
				]
			: []),
		bodyText(
			'Slug',
			'slug',
			`${wrapper}.slug`,
			'e.g. product-updates',
			'The address part of the space. Defaults to one made from the title. Must be unique.',
		),
		{
			displayName: 'Space Group ID',
			name: 'parentId',
			type: 'number',
			default: 0,
			typeOptions: { minValue: 0 },
			description: 'The ID of the space group to put the space in. 0 means no group.',
			routing: { send: { type: 'body', property: `${wrapper}.parent_id` } },
		},
		...(includeCore
			? [
					bodyText(
						'Title',
						'title',
						`${wrapper}.title`,
						'e.g. Product Updates',
						"The space's name, shown in the sidebar",
					),
				]
			: []),
	];
}

export const spaceFields: INodeProperties[] = [
	{ ...spaceLocator, displayOptions: { show: show(['delete', 'get', 'update']) } },
	{
		...bodyText(
			'Title',
			'title',
			'space.title',
			'e.g. Product Updates',
			"The space's name, shown in the sidebar",
		),
		required: true,
		displayOptions: { show: show(['create']) },
	},
	{
		displayName: 'Privacy',
		name: 'privacy',
		description: 'Who can find the space and see its posts',
		type: 'options',
		options: SPACE_PRIVACY_OPTIONS,
		default: 'public',
		required: true,
		displayOptions: { show: show(['create']) },
		routing: { send: { type: 'body', property: 'space.privacy' } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['create']) },
		options: optionalSpaceFields('space', false),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show(['update']) },
		options: optionalSpaceFields('data', true),
	},
	...getManyFields(show(['getAll'])),
	...outputFields(show(['create', 'get', 'getAll', 'update']), 'id', SPACE_ALL_FIELDS),
];
