import type { IExecuteSingleFunctions } from 'n8n-workflow';

/**
 * FluentCommunity-specific path tokens that can't be read straight from a
 * parameter, keyed by token name. Each resolver returns the raw value; the
 * routing helpers encode it as a path segment. The resources add their own.
 */
export type PathResolver = (this: IExecuteSingleFunctions) => Promise<string>;

export const pathResolvers: Record<string, PathResolver> = {};
