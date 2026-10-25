/**
 * Importing this module registers the mock backend with the API client.
 * It only answers requests while mock mode is on (EXPO_PUBLIC_USE_MOCKS=1,
 * or setMockMode(true) at runtime).
 */
import { registerMockHandler } from '../utils/api';
import { mockRequest } from './router';

registerMockHandler(mockRequest);

export * as MockData from './fixtures';
export { mockRequest };
