import { sessionReducer, initialState } from './session.reducer';

describe('Session Reducer', () => {
  describe('an unknown action', () => {
    it('should return the previous state', () => {
      const action = {} as any;

      const result = sessionReducer(initialState, action);

      expect(result).toBe(initialState);
    });
  });
});
