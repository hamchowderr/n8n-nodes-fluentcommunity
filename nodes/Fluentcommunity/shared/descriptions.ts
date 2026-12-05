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
	description: "The space. By slug, it is the part after /space/ in the space's address, such as 'test-space'.",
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

/** A community member, addressed by username (the profile routes take it). */
export const memberLocator: INodeProperties = {
	displayName: 'Member',
	name: 'username',
	description: 'The community member, by their username',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a member...',
			typeOptions: { searchListMethod: 'searchMembers', searchable: true },
		},
		{
			displayName: 'By Username',
			name: 'username',
			type: 'string',
			placeholder: 'e.g. nathan',
		},
		{
			displayName: 'By URL',
			name: 'url',
			type: 'string',
			placeholder: 'e.g. https://example.com/portal/u/nathan/',
			validation: [
				{
					type: 'regex',
					properties: {
						regex: '^https?://.+/u/[^/?#]+',
						errorMessage: 'Enter the address of a profile page, e.g. .../u/nathan/',
					},
				},
			],
			extractValue: { type: 'regex', regex: '/u/([^/?#]+)' },
		},
	],
};

/**
 * A WordPress user, by user ID. Adding someone to a space or a course takes
 * the WordPress user ID, and works for users who have no community profile yet.
 */
export const userLocator: INodeProperties = {
	displayName: 'User',
	name: 'userId',
	description: "The WordPress user, by their numeric user ID. A member's 'User ID' field holds it.",
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a member...',
			typeOptions: { searchListMethod: 'searchUsers', searchable: true },
		},
		{
			displayName: 'By WordPress User ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 42',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[0-9]+$', errorMessage: 'Enter a number, e.g. 42' },
				},
			],
		},
	],
};

/**
 * A post, by ID. The API calls posts "feeds". Post addresses use the slug,
 * not the ID, so there is no URL mode.
 */
export const postLocator: INodeProperties = {
	displayName: 'Post',
	name: 'postId',
	description: 'The post, by its numeric ID',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a post...',
			typeOptions: { searchListMethod: 'searchPosts', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 128',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[0-9]+$', errorMessage: 'Enter a number, e.g. 128' },
				},
			],
		},
	],
};

/** A comment on the chosen post, by ID. The list shows that post's comments. */
export const commentLocator: INodeProperties = {
	displayName: 'Comment',
	name: 'commentId',
	description: 'The comment, by its numeric ID',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a comment...',
			typeOptions: { searchListMethod: 'searchComments', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 512',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[0-9]+$', errorMessage: 'Enter a number, e.g. 512' },
				},
			],
		},
	],
};

/** A course, by ID. Course routes take the numeric ID. */
export const courseLocator: INodeProperties = {
	displayName: 'Course',
	name: 'courseId',
	description: 'The course, by its numeric ID',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a course...',
			typeOptions: { searchListMethod: 'searchCourses', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 14',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[0-9]+$', errorMessage: 'Enter a number, e.g. 14' },
				},
			],
		},
	],
};

/** A space group, by ID (the space group routes take the numeric ID). */
export const spaceGroupLocator: INodeProperties = {
	displayName: 'Space Group',
	name: 'groupId',
	description: 'The space group, by its numeric ID',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a space group...',
			typeOptions: { searchListMethod: 'searchSpaceGroups', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 4',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[0-9]+$', errorMessage: 'Enter a number, e.g. 4' },
				},
			],
		},
	],
};

/** A space or course, by numeric ID, for the few routes that take an ID instead of a slug. */
export const spaceIdLocator: INodeProperties = {
	displayName: 'Space',
	name: 'spaceId',
	description: 'The space or course, by its numeric ID',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a space...',
			typeOptions: { searchListMethod: 'searchSpaceIds', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 3',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[0-9]+$', errorMessage: 'Enter a number, e.g. 3' },
				},
			],
		},
	],
};

/** A section of the chosen course, by ID. The list shows that course's sections. */
export const sectionLocator: INodeProperties = {
	displayName: 'Section',
	name: 'sectionId',
	description: 'The course section, by its numeric ID',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a section...',
			typeOptions: { searchListMethod: 'searchSections', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 8',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[0-9]+$', errorMessage: 'Enter a number, e.g. 8' },
				},
			],
		},
	],
};

/** A lesson of the chosen course, by ID. The list shows that course's lessons. */
export const lessonLocator: INodeProperties = {
	displayName: 'Lesson',
	name: 'lessonId',
	description: 'The lesson, by its numeric ID',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a lesson...',
			typeOptions: { searchListMethod: 'searchLessons', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 9',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[0-9]+$', errorMessage: 'Enter a number, e.g. 9' },
				},
			],
		},
	],
};

export const MEMBER_STATUS_OPTIONS = [
	{ name: 'Active', value: 'active' },
	{ name: 'Blocked', value: 'blocked', description: 'Hides their posts and comments' },
	{ name: 'Pending', value: 'pending', description: 'Waiting for approval' },
];

export const SORT_DIRECTION_OPTIONS = [
	{ name: 'Ascending', value: 'ASC' },
	{ name: 'Descending', value: 'DESC' },
];

/** Fields kept by 'Simplify' for members. */
export const MEMBER_SIMPLE_FIELDS = [
	'user_id',
	'username',
	'display_name',
	'status',
	'is_verified',
	'total_points',
	'avatar',
	'last_activity',
	'created_at',
	'permalink',
];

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

/**
 * Fields kept by 'Simplify' for posts. Post responses carry the text only as
 * HTML in `message_rendered`; the Markdown `message` comes back only with
 * `context=edit`.
 */
export const POST_SIMPLE_FIELDS = [
	'id',
	'title',
	'message_rendered',
	'space_id',
	'user_id',
	'status',
	'comments_count',
	'reactions_count',
	'created_at',
	'permalink',
];

export const POST_ORDER_OPTIONS = [
	{ name: 'Alphabetical', value: 'alphabetical', description: 'By the post slug, A to Z' },
	{ name: 'Latest', value: 'latest', description: 'Newest first' },
	{ name: 'Most Liked', value: 'likes' },
	{ name: 'New Activity', value: 'new_activity', description: 'Most recently active first' },
	{ name: 'Oldest', value: 'oldest' },
	{
		name: 'Popular',
		value: 'popular',
		description: 'Recent posts with most comments and reactions first',
	},
	{
		name: 'Unanswered',
		value: 'unanswered',
		description: 'Only posts without comments, newest first',
	},
];

/** Fields kept by 'Simplify' for comments. */
export const COMMENT_SIMPLE_FIELDS = [
	'id',
	'post_id',
	'parent_id',
	'user_id',
	'message',
	'status',
	'reactions_count',
	'created_at',
	'updated_at',
];

/** Fields kept by 'Simplify' for courses. */
export const COURSE_SIMPLE_FIELDS = [
	'id',
	'title',
	'slug',
	'status',
	'privacy',
	'description',
	'students_count',
	'created_by',
	'created_at',
	'updated_at',
];

/**
 * Every top-level field FluentCommunity returns per record (free 2.16, seen live
 * on 2026-12-04), for the 'Output' > 'Selected Fields' picker.
 */
export const MEMBER_ALL_FIELDS = [
	'avatar',
	'badge',
	'badge_slugs',
	'cover_photo',
	'created_at',
	'display_name',
	'email',
	'first_name',
	'has_custom_avatar',
	'headline',
	'is_restricted',
	'is_verified',
	'last_activity',
	'last_name',
	'meta',
	'moderation_note',
	'permalink',
	'short_description',
	'short_description_rendered',
	'social_links',
	'status',
	'total_points',
	'user_id',
	'username',
	'website',
];

export const SPACE_ALL_FIELDS = [
	'cover_photo',
	'created_at',
	'created_by',
	'description',
	'description_rendered',
	'header_links',
	'id',
	'logo',
	'membership',
	'parent_id',
	'permissions',
	'privacy',
	'serial',
	'settings',
	'slug',
	'status',
	'title',
	'topics',
	'type',
	'updated_at',
];

export const POST_ALL_FIELDS = [
	'comments',
	'comments_count',
	'content_type',
	'created_at',
	'default_comment_sort_by',
	'featured_image',
	'id',
	'is_sticky',
	'message',
	'message_rendered',
	'meta',
	'permalink',
	'priority',
	'privacy',
	'reactions',
	'reactions_count',
	'scheduled_at',
	'seo_title',
	'slug',
	'space',
	'space_id',
	'status',
	'terms',
	'title',
	'type',
	'user_id',
	'xprofile',
];

export const COMMENT_ALL_FIELDS = [
	'content_type',
	'created_at',
	'id',
	'is_sticky',
	'message',
	'message_rendered',
	'meta',
	'parent_id',
	'post_id',
	'reactions_count',
	'status',
	'type',
	'updated_at',
	'user_id',
	'xprofile',
];

export const COURSE_ALL_FIELDS = [
	'category_ids',
	'completed_students',
	'course_type',
	'cover_photo',
	'created_at',
	'created_by',
	'description',
	'id',
	'lessonsCount',
	'lockscreen',
	'logo',
	'overAllProgress',
	'owner',
	'parent_id',
	'privacy',
	'sectionsCount',
	'serial',
	'settings',
	'slug',
	'status',
	'students_count',
	'title',
	'type',
	'updated_at',
];

/** Fields kept by 'Simplified' for a reaction: who reacted, and when. */
export const REACTION_SIMPLE_FIELDS = [
	'id',
	'user_id',
	'type',
	'object_type',
	'object_id',
	'created_at',
	'xprofile',
];

/** Every field a reaction has (source 2.17.0: the model hides `ip_address`), for 'Selected Fields'. */
export const REACTION_ALL_FIELDS = [
	'created_at',
	'id',
	'object_id',
	'object_type',
	'parent_id',
	'type',
	'updated_at',
	'user_id',
	'xprofile',
];

/** Every field a course section or lesson has (live, nodes-lab, 2026-12-05). Sections add `lessons`. */
export const COURSE_CONTENT_ALL_FIELDS = [
	'comments_count',
	'content_type',
	'created_at',
	'expired_at',
	'featured_image',
	'id',
	'is_sticky',
	'message',
	'message_rendered',
	'meta',
	'parent_id',
	'priority',
	'privacy',
	'reactions_count',
	'scheduled_at',
	'slug',
	'space_id',
	'status',
	'title',
	'type',
	'updated_at',
	'user_id',
];

/** Fields kept by 'Simplified' for a course section. */
export const SECTION_SIMPLE_FIELDS = [
	'id',
	'title',
	'slug',
	'status',
	'priority',
	'space_id',
	'scheduled_at',
	'created_at',
	'updated_at',
];

/** Fields kept by 'Simplified' for a lesson. `parent_id` is its section. */
export const LESSON_SIMPLE_FIELDS = [
	'id',
	'title',
	'slug',
	'status',
	'parent_id',
	'space_id',
	'priority',
	'message',
	'scheduled_at',
	'updated_at',
];
