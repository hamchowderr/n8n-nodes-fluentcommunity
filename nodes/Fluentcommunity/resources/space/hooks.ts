import type {
	IDataObject,
	IExecuteSingleFunctions,
	IN8nHttpFullResponse,
	INodeExecutionData,
} from 'n8n-workflow';
import { resolveIdParameter } from '../../shared/routing';
import { fluentApiRequest, getPath } from '../../shared/transport';

/**
 * postReceive for Update Space: the response holds only `message` and
 * `redirect_url`, so the space is read back. When the slug changed,
 * `redirect_url` is the space's new address (`.../space/{new-slug}/home`);
 * the new slug is taken from there because FluentCommunity slugifies it.
 */
export async function readSpaceAfterUpdate(
	this: IExecuteSingleFunctions,
	_items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const redirect = String(getPath(response.body, 'redirect_url') ?? '');
	const fromRedirect = /\/space\/([A-Za-z0-9_-]+)/.exec(redirect)?.[1];
	const slug = fromRedirect
		? encodeURIComponent(fromRedirect)
		: await resolveIdParameter.call(this, 'spaceSlug');
	const body = await fluentApiRequest.call(this, 'GET', `/spaces/${slug}/by-slug`, {}, undefined, {
		expectKey: 'space',
		itemIndex: this.getItemIndex(),
	});
	return [{ json: (getPath(body, 'space') as IDataObject) ?? {} }];
}
