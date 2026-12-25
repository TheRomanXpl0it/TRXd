import type { HandleClientError } from '@sveltejs/kit';
import { httpErrorMessage, userError } from '$lib/utils/errors';

export const handleError: HandleClientError = ({ error, message, status }) => {
	return { message: userError(error, httpErrorMessage(status, message)) };
};
