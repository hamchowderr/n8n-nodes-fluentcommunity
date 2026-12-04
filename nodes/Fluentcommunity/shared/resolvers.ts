import type { IExecuteSingleFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { pathSegment } from './connection';
import { fluentApiRequest, getPath } from './transport';

/**
 * FluentCommunity-specific path tokens that can't be read straight from a
 * parameter, keyed by token name. Each resolver returns the raw value; the
 * routing helpers encode it as a path segment.
 */
export type PathResolver = (this: IExecuteSingleFunctions) => Promise<string>;

function itemIndexOf(context: IExecuteSingleFunctions): number {
	try {
		return context.getItemIndex();
	} catch {
		return 0;
	}
}

/**
 * `{memberUserId}`: member writes (`PATCH /members/{user_id}`) take the
 * WordPress user ID, but the Member picker holds the username, which is what
 * the profile routes take. The profile gives the user ID.
 */
async function memberUserId(this: IExecuteSingleFunctions): Promise<string> {
	const itemIndex = itemIndexOf(this);
	const username = String(
		this.getNodeParameter('username', undefined, { extractValue: true }) ?? '',
	);
	let segment: string;
	try {
		segment = pathSegment(username);
	} catch {
		throw new NodeOperationError(
			this.getNode(),
			`'${username}' in 'Member' isn't a valid username`,
			{
				description: 'Choose a member from the list, or enter their username.',
				itemIndex,
			},
		);
	}
	const response = await fluentApiRequest.call(this, 'GET', `/profile/${segment}`, {}, undefined, {
		expectKey: 'profile',
		itemIndex,
	});
	const userId = getPath(response, 'profile.user_id');
	if (userId === undefined || userId === null) {
		throw new NodeOperationError(this.getNode(), `No member has the username '${username}'`, {
			description: "Check the username in 'Member'.",
			itemIndex,
		});
	}
	return String(userId);
}

export const pathResolvers: Record<string, PathResolver> = { memberUserId };
